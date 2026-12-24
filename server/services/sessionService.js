const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Session = require('../models/Session');

const ACCESS_TTL = '15m';
const REFRESH_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const REFRESH_COOKIE = 'sox_refresh';
const hash = value => crypto.createHash('sha256').update(value).digest('hex');

function cookieOptions() {
  const production = process.env.NODE_ENV === 'production';
  return { httpOnly: true, secure: production, sameSite: production ? 'none' : 'lax', path: '/api/auth', maxAge: REFRESH_TTL_MS };
}

function accessToken(userId, sessionId) {
  return jwt.sign({ user: { id: String(userId) }, sid: String(sessionId), type: 'access' }, process.env.JWT_SECRET, { expiresIn: ACCESS_TTL });
}

async function createSession(res, userId) {
  const refresh = crypto.randomBytes(48).toString('base64url');
  const session = await Session.create({ user: userId, refreshTokenHash: hash(refresh), expiresAt: new Date(Date.now() + REFRESH_TTL_MS) });
  res.cookie(REFRESH_COOKIE, refresh, cookieOptions());
  return { token: accessToken(userId, session._id), session };
}

async function rotateSession(req, res) {
  const refresh = req.cookies?.[REFRESH_COOKIE];
  if (!refresh) return null;
  const session = await Session.findOneAndUpdate({ refreshTokenHash: hash(refresh), revokedAt: null, expiresAt: { $gt: new Date() } }, { $set: { revokedAt: new Date() } });
  if (!session) return null;
  return createSession(res, session.user);
}

async function revokeRefreshSession(req) {
  const refresh = req.cookies?.[REFRESH_COOKIE];
  if (refresh) await Session.updateOne({ refreshTokenHash: hash(refresh), revokedAt: null }, { $set: { revokedAt: new Date() } });
}

async function revokeSession(sessionId) {
  if (sessionId) await Session.updateOne({ _id: sessionId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

function clearSessionCookie(res) { const { maxAge, ...options } = cookieOptions(); res.clearCookie(REFRESH_COOKIE, options); }
module.exports = { createSession, rotateSession, revokeSession, revokeRefreshSession, clearSessionCookie, accessToken };
