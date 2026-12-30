// server/routes/games.js
const express = require('express');
const router  = express.Router();
const authMiddleware = require('../middleware/auth');
const Game = require('../models/Game');
const User = require('../models/User');
const DailyPuzzle = require('../models/DailyPuzzle');
const ReviewUsage = require('../models/ReviewUsage');
const EngineJob = require('../models/EngineJob');
const { engineLimiter } = require('../middleware/rateLimits');
const { getPreparedPuzzle, queuePuzzleRefill } = require('../services/preparedPuzzles');
const {
  ENGINE_VERSION,
  annotateGame,
  buildReviewSummary,
  generatePuzzlesFromAnnotations,
  checkPuzzleAnswer,
  getBestMove
} = require('../services/engineService');

// =============================================================================
// ─── 1. STATIC PATH COMPONENT ENDPOINTS (EXPLICIT MATCHES) ───────────────────
// =============================================================================

// ─── GAME MATCH HISTORY METADATA ───
router.get('/history', authMiddleware, async (req, res) => {
  try {
    const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);
    const offset = req.query.offset === undefined ? 0 : Number(req.query.offset);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50 ||
        !Number.isInteger(offset) || offset < 0) {
      return res.status(400).json({ msg: 'Invalid game history pagination.' });
    }

    const games = await Game.find({ players: req.user.id, status: { $ne: 'ONGOING' } })
      .sort({ endDate: -1 })
      .skip(offset)
      .limit(limit)
      .populate('players', 'username')
      .populate('winner', 'username');
    res.json(games);
  } catch (err) {
    console.error('[History Route Error]:', err.message);
    res.status(500).send('Server Error');
  }
});

// ─── COMPETITIVE MATCHMAKING LEADERBOARD ───
router.get('/leaderboard', async (req, res) => {
  try {
    const users = await User.find()
      .sort({ elo: -1 })
      .limit(10)
      .select('username elo');
    res.json(users);
  } catch (err) {
    console.error('[Leaderboard Route Error]:', err.message);
    res.status(500).send('Server Error');
  }
});

// ─── PROGRESSIVE ADAPTIVE TRAINING: INFINITE GENERATE ───
router.get('/puzzle/infinite-generate', authMiddleware, engineLimiter, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: 'User not found' });
    const competitiveRating = user.elo || 1200;
    const puzzle = getPreparedPuzzle(competitiveRating);
    queuePuzzleRefill(competitiveRating);

    res.json({
      difficulty: puzzle.difficulty,
      competitiveRating,
      userCurrentRating: user.puzzleRating || 1200,
      puzzle
    });

  } catch (err) {
    console.error('[Adaptive Puzzle Generation Pipeline Error]:', err.message);
    res.status(500).json({ msg: 'Generation engine failed to yield positional states.' });
  }
});

router.get('/puzzle/daily', authMiddleware, engineLimiter, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('elo puzzleRating');
    if (!user) return res.status(404).json({ msg: 'User not found' });
    const ratingBand = Math.max(400, Math.min(2600, Math.round((user.elo || 1200) / 400) * 400));
    const date = new Date().toISOString().slice(0, 10);
    let daily = await DailyPuzzle.findOne({ date, ratingBand }).lean();
    if (!daily) {
      const puzzle = getPreparedPuzzle(ratingBand, date);
      try { daily = await DailyPuzzle.create({ date, ratingBand, puzzle }); }
      catch (error) {
        if (error.code !== 11000) throw error;
        daily = await DailyPuzzle.findOne({ date, ratingBand }).lean();
      }
    }
    res.json({ puzzle: daily.puzzle, date, competitiveRating: user.elo || 1200, userCurrentRating: user.puzzleRating || 1200 });
  } catch (error) {
    console.error('[Daily Puzzle]', error.message);
    res.status(503).json({ msg: 'Today’s puzzle is still preparing. Please try again shortly.' });
  }
});

// ─── PROGRESSIVE ADAPTIVE TRAINING: SUBMIT RESPONSE ───
router.post('/puzzle/infinite-submit', authMiddleware, engineLimiter, async (req, res) => {
  const { answer, position, mode = 'rated' } = req.body && typeof req.body === 'object'
    ? req.body
    : {};
  if (!Number.isInteger(answer) || answer < 0 || answer > 80 ||
      !Array.isArray(position) || position.length > 80 ||
      position.some(move => !Number.isInteger(move) || move < 0 || move > 80) ||
      !['rated', 'practice', 'daily'].includes(mode)) {
    return res.status(400).json({ msg: 'A position and numerical answer are required' });
  }

  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: 'User not found' });
    const competitiveRating = user.elo || 1200;
    const result = await checkPuzzleAnswer(position, answer, competitiveRating);
    if (result.invalid) return res.status(400).json({ msg: 'That move is not legal in this position.' });
    if (result.analysisComplete === false) return res.status(503).json({ msg: 'The engine could not finish its analysis. Please try again.' });
    const isCorrect = result.correct;
    const oldRating = user.puzzleRating || 1200;
    const expectedScore = 1 / (1 + Math.pow(10, (competitiveRating - oldRating) / 400));
    const proposedDelta = Math.round(24 * ((isCorrect ? 1 : 0) - expectedScore));
    user.puzzleRating = mode === 'rated' ? Math.max(100, oldRating + proposedDelta) : oldRating;
    const ratingDelta = user.puzzleRating - oldRating;
    if (mode === 'rated') await user.save();

    res.json({
      correct: isCorrect,
      newRating: user.puzzleRating,
      delta: mode === 'rated' ? ratingDelta : null,
      bestMove: result.bestMove,
      theme: result.theme,
      played: result.played,
      best: result.best,
      searchDepth: result.searchDepth
    });
  } catch (err) {
    console.error('[Puzzle Submission Pipeline Error]:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── BASELINE MATCH PUZZLE VERIFY ENDPOINT ───
router.post('/puzzle/check', authMiddleware, engineLimiter, async (req, res) => {
  try {
    const { position, answer } = req.body && typeof req.body === 'object'
      ? req.body
      : {};
    if (!Array.isArray(position) || position.length > 80 ||
        position.some(move => !Number.isInteger(move) || move < 0 || move > 80) ||
        !Number.isInteger(answer) || answer < 0 || answer > 80) {
      return res.status(400).json({ msg: 'A valid position and move are required' });
    }
    const result = await checkPuzzleAnswer(position, answer, 3500);
    if (result.invalid) return res.status(400).json({ msg: 'That move is not legal in this position.' });
    if (result.analysisComplete === false) return res.status(503).json({ msg: 'The engine could not finish its analysis. Please try again.' });
    res.json(result);
  } catch (err) {
    console.error('[Manual Check Endpoint Trap Failure]:', err.message);
    res.status(500).json({ msg: 'Evaluation network handshake error', error: err.message });
  }
});

// ─── MATCH ENGINE IN-GAME LIVE HELPER EXTRACTOR ───
router.post('/hint', authMiddleware, engineLimiter, async (req, res) => {
  try {
    const { moves = [] } = req.body && typeof req.body === 'object'
      ? req.body
      : {};
    if (!Array.isArray(moves) || moves.length > 80 ||
        moves.some(move => !Number.isInteger(move) || move < 0 || move > 80)) {
      return res.status(400).json({ msg: 'A valid move sequence is required' });
    }

    const user = await User.findById(req.user.id).select('elo');
    if (!user) return res.status(404).json({ msg: 'User not found' });
    const result = await getBestMove(moves, 3500, { bestOnly: true, nodeLimit: 200000, timeLimitMs: 1500 });
    res.json(result);
  } catch (err) {
    console.error('[Live Match Optimization Extraction Mistake]:', err.message);
    res.status(500).json({ msg: 'Handshake pipeline extraction failure', error: err.message });
  }
});

// =============================================================================
// ─── 2. DYNAMIC PARAMETER ROUTES (REGEX GUARDED AGAINST AMBIGUITY) ──────────
// =============================================================================

// ─── GET SINGLE MATCH RECORD FROM MOUNT PROFILE ───
router.get('/:id([0-9a-fA-F]{24})', authMiddleware, async (req, res) => {
  try {
    const game = await Game.findById(req.params.id)
      .populate('players', 'username elo')
      .populate('winner',  'username');

    if (!game) return res.status(404).json({ msg: 'Game compilation profile missing' });

    const isPlayer = game.players.some(p => p._id.toString() === req.user.id);
    if (!isPlayer) return res.status(403).json({ msg: 'Access Denied: Player mismatch error' });

    res.json(game);
  } catch (err) {
    console.error('[Game Fetch Error]:', err.message);
    res.status(500).send('Server Error');
  }
});

// ─── POST-GAME ENGINE GRAPH ANALYSIS REVIEW ───
router.get('/:id([0-9a-fA-F]{24})/review', authMiddleware, engineLimiter, async (req, res) => {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ msg: 'Game profile entry not found' });

    const isPlayer = game.players.some(p => p.toString() === req.user.id);
    if (!isPlayer) return res.status(403).json({ msg: 'Access Denied: Player mismatch error' });

    if (game.status === 'ONGOING') return res.status(409).json({ msg: 'Finish the game before requesting a review.' });
    const hasCompleteAnnotations = game.annotations.length === game.moves.length &&
      game.annotations.length > 0 &&
      game.annotations.every(annotation =>
        Array.isArray(annotation.positionStateBefore) &&
        typeof annotation.quality === 'string' &&
        typeof annotation.explanation === 'string' &&
        typeof annotation.recommendation === 'string' &&
        (annotation.analysisComplete === false || (Number.isFinite(annotation.positionEvaluation) &&
        Number.isFinite(annotation.positionEvaluationAfter)))
      );
    if (game.reviewedAt && hasCompleteAnnotations && game.reviewSummary?.engineVersion === ENGINE_VERSION) {
      return res.json({
        annotations:   game.annotations,
        reviewSummary: game.reviewSummary,
        cached:        true,
      });
    }

    if (!game.moves || game.moves.length === 0) {
      return res.status(400).json({ msg: 'Zero move indices reported' });
    }

    const user = await User.findById(req.user.id).select('membership');
    const isPlus = user?.membership?.plan === 'plus' && user?.membership?.status === 'active';
    const today = new Date().toISOString().slice(0, 10);
    let reservation = null;
    if (!isPlus) {
      reservation = await ReviewUsage.findOneAndUpdate({ user: user._id, date: today, count: { $lt: 3 } }, { $inc: { count: 1 } }, { new: true });
      if (!reservation) {
        try { reservation = await ReviewUsage.create({ user: user._id, date: today, count: 1 }); }
        catch (error) {
          if (error.code === 11000) reservation = await ReviewUsage.findOneAndUpdate({ user: user._id, date: today, count: { $lt: 3 } }, { $inc: { count: 1 } }, { new: true });
          else throw error;
        }
      }
      if (!reservation) return res.status(402).json({ code: 'REVIEW_LIMIT_REACHED', msg: 'Free accounts include 3 new game reviews per day. Upgrade to SOX Plus for unlimited reviews and deeper coach insights.' });
    }

    const key = `review:${game._id}:${ENGINE_VERSION}`;
    let job;
    try { job = await EngineJob.create({ key, kind: 'review', owner: req.user.id, game: game._id, usage: reservation?._id || null }); }
    catch (error) {
      if (error.code !== 11000) throw error;
      if (reservation) await ReviewUsage.updateOne({ _id: reservation._id, count: { $gt: 0 } }, { $inc: { count: -1 } });
      job = await EngineJob.findOne({ key });
    }
    return res.status(202).json({ jobId: job._id, status: job.status });
  } catch (err) {
    console.error('[Review Engine Error Block]:', err.message);
    res.status(500).json({ msg: 'Engine review compilation timeout', error: err.message });
  }
});

// ─── REVIEW PUZZLES GENERATION ───
async function reviewPuzzles(req, res) {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ msg: 'Target Game Entry Absent' });

    const isPlayer = game.players.some(player =>
      player.toString() === req.user.id
    );
    if (!isPlayer) return res.status(403).json({ msg: 'Access denied' });

    if (!game.reviewedAt || game.annotations.length === 0 || game.reviewSummary?.engineVersion !== ENGINE_VERSION) {
      return res.status(400).json({ msg: 'Please call the baseline review pipeline endpoint first.' });
    }

    const puzzles = generatePuzzlesFromAnnotations(game.moves, game.annotations);
    res.json({ puzzles, count: puzzles.length });
  } catch (err) {
    console.error('[Review Analysis Extraction Failure]:', err.message);
    res.status(500).send('Server Error');
  }
}

router.get('/:id([0-9a-fA-F]{24})/puzzles', authMiddleware, reviewPuzzles);
router.post('/:id([0-9a-fA-F]{24})/puzzles', authMiddleware, reviewPuzzles);

module.exports = router;
