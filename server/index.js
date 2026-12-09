
require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Session = require('./models/Session');

const { LiveCoordinator } = require('./classes/LiveCoordinator');
const { startEngineJobs, stopEngineJobs } = require('./services/engineJobs');

const app = express();
const server = http.createServer(app);
app.set('trust proxy', 1);

const PORT = process.env.PORT || 5001;

if (process.send) {
  const {monitorEventLoopDelay}=require('node:perf_hooks');
  const delay=monitorEventLoopDelay({resolution:20});delay.enable();
  const metrics=setInterval(()=>{process.send?.({type:'metrics',cpu:process.cpuUsage(),memory:process.memoryUsage(),eventLoopP99Ms:delay.percentile(99)/1e6});delay.reset();},1000);metrics.unref();
}

// ─── CONFIGURATION ────────────────────────────────────────────────────────────

const missingRequiredConfig = ['MONGO_URI', 'JWT_SECRET']
  .filter(key => !process.env[key]);
if (missingRequiredConfig.length) {
  console.error(`[Startup] Required configuration is missing: ${missingRequiredConfig.join(', ')}`);
  process.exit(1);
}

const allowedOrigins = [
  'http://localhost:3000',
  ...(process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',').map(url => url.trim())
    : [])
].filter(Boolean);

function allowOrigin(origin, callback) {
  const isAllowed =
    !origin || allowedOrigins.includes(origin);

  if (isAllowed) return callback(null, true);

  console.error('[CORS] Rejected origin:', origin);
  return callback(new Error('Origin not allowed by CORS'));
}

app.use(cors({
  origin: allowOrigin,
  credentials: true
}));
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

// ─── HEALTH AND READINESS ─────────────────────────────────────────────────────

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    engineVersion: require('./services/engineService').ENGINE_VERSION,
    revision: process.env.RENDER_GIT_COMMIT || null,
    database: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected'
  });
});

app.get('/ready', (req, res) => {
  if (mongoose.connection.readyState !== 1 || !live.healthy) {
    return res.status(503).json({
      status: 'not_ready',
      database: 'disconnected'
    });
  }

  res.status(200).json({ status: 'ready' });
});

// ─── API ROUTES ───────────────────────────────────────────────────────────────

app.use('/api/users', require('./routes/users'));
app.use('/api/auth', require('./routes/auth'));
const gamesRouter = require('./routes/games');

app.use('/api/games', gamesRouter);
app.use('/api/bots', require('./routes/bots'));
app.use('/api/jobs', require('./routes/jobs'));

// ─── SOCKET.IO ────────────────────────────────────────────────────────────────

const io = new Server(server, {
  cors: {
    origin: allowOrigin,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

const live = new LiveCoordinator(io);

// Authenticate socket connections.
io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token;

  if (!token) {
    return next(new Error('Authentication token missing'));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.user?.id || decoded.type !== 'access' || !decoded.sid) {
      return next(new Error('Invalid authentication token'));
    }
    const session = await Session.exists({ _id: decoded.sid, user: decoded.user.id, revokedAt: null, expiresAt: { $gt: new Date() } });
    if (!session) return next(new Error('Session expired'));
    socket.userId = decoded.user.id;
    next();
  } catch (err) {
    next(new Error('Invalid or expired authentication token'));
  }
});

app.use((err, req, res, _next) => {
  if (err?.message === 'Origin not allowed by CORS') return res.status(403).json({ msg: 'Origin is not allowed.' });
  console.error('[HTTP] Unhandled error:', err);
  return res.status(500).json({ msg: 'An unexpected error occurred.' });
});

// ─── REALTIME GAME EVENTS ─────────────────────────────────────────────────────

io.on('connection', socket => {
  const connected = live.run(socket, 'connect');
  connected.catch(() => socket.disconnect(true));
  socket.on('ping_latency', () => socket.emit('pong_latency'));
  for (const event of ['findGame','cancelFindGame','createFriendGame','joinGame',
    'requestGameState','makeMove','resign','offerDraw','acceptDraw','declineDraw',
    'sendChatMessage','joinTournamentQueue','leaveTournamentQueue','requestTournamentState','disconnect']) {
    socket.on(event, async (payload, acknowledge) => {
      try {
        await connected;
        const result = await live.run(socket, event, payload);
        if (typeof acknowledge === 'function') acknowledge(result || {ok:true});
      } catch (error) {
        console.error(`[Live] ${event} failed:`, error.message);
        if (typeof acknowledge === 'function') acknowledge({error:'Unable to complete this action. Please retry.'});
        const errorEvent = event === 'findGame' ? 'matchmakingError' : event.toLowerCase().includes('tournament') ? 'tournamentError' : 'gameJoinError';
        socket.emit(errorEvent, {message:'Unable to complete this action. Please reconnect and retry.'});
      }
    });
  }
});

// ─── DATABASE AND SERVER STARTUP ──────────────────────────────────────────────

let shuttingDown = false;

async function startServer() {
  try {
    console.log('[Startup] Connecting to MongoDB...');

    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 15000
    });

    console.log('[Startup] MongoDB connected successfully.');
    await live.start();
    startEngineJobs();

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`[Server] Listening on port ${server.address().port}`);
      process.send?.({type:'ready',port:server.address().port});
    });

    // Keep the optional engine service warm.
    if (process.env.SOX_ENGINE_URL) {
      const engineUrl = process.env.SOX_ENGINE_URL;

      const heartbeat = async () => {
        try {
          const response = await fetch(engineUrl);
          console.log(
            `[Engine] Keepalive response: HTTP ${response.status}`
          );
        } catch (err) {
          console.warn('[Engine] Keepalive failed:', err.message);
        }
      };

      const heartbeatTimer = setInterval(heartbeat, 10 * 60 * 1000);
      heartbeatTimer.unref();

      console.log('[Engine] Keepalive enabled for:', engineUrl);
    }
  } catch (err) {
    console.error('[Startup] Failed to start server:', err);
    process.exitCode = 1;
    await live.close().catch(() => {});
    await mongoose.disconnect().catch(() => {});
  }
}

// ─── CONNECTION MONITORING ───────────────────────────────────────────────────

mongoose.connection.on('error', (err) => {
  console.error('[MongoDB] Connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.error('[MongoDB] Connection lost.');
});

// ─── GRACEFUL SHUTDOWN ────────────────────────────────────────────────────────

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  live.closing = true;

  console.log(`[Shutdown] Received ${signal}; closing services...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[Shutdown] Forced exit after timeout.');
    process.exit(1);
  }, 10000);

  forceExitTimer.unref();

  try {
    await new Promise(resolve => {
      if (!server.listening) return resolve();

      server.close(resolve);
      io.close();
    });

    await live.close();
    stopEngineJobs();
    await mongoose.disconnect();

    console.log('[Shutdown] Services closed.');
    process.exit(0);
  } catch (err) {
    console.error('[Shutdown] Error:', err);
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

startServer();
