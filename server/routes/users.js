
console.log('--- The users.js route file was successfully loaded! ---');

// server/routes/users.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Game = require('../models/Game');
const ReviewUsage = require('../models/ReviewUsage');
const auth = require('../middleware/auth'); // Make sure the path to your middleware is correct
const { authLimiter, mutationLimiter } = require('../middleware/rateLimits');
const { createSession } = require('../services/sessionService');

// --- REGISTER ROUTE ---
router.post('/register', authLimiter, async (req, res) => {
  const { username, email, password } = req.body;
  try {
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedUsername = typeof username === 'string' ? username.trim() : '';
    if (normalizedUsername.length < 3 || !/.+@.+\..+/.test(normalizedEmail) || typeof password !== 'string' || password.length < 10) return res.status(400).json({ msg: 'Use a username of at least 3 characters, a valid email, and a password of at least 10 characters.' });
    let user = await User.findOne({ email: normalizedEmail });
    if (user) { return res.status(400).json({ msg: 'User with that email already exists' }); }
    user = await User.findOne({ username: normalizedUsername });
    if (user) { return res.status(400).json({ msg: 'Username is already taken' }); }

    user = new User({ username: normalizedUsername, email: normalizedEmail, password });
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    await user.save();

    const { token } = await createSession(res, user.id);
    res.status(201).json({ token });
  } catch (err) {
  if (err.code === 11000) return res.status(409).json({ msg: 'That username or email is already in use.' });
  console.error("REGISTER ERROR:", err.message);
  res.status(500).json({ msg: 'Unable to create your account.' });
}
});

// --- LOGIN ROUTE ---
router.post('/login', authLimiter, async (req, res) => {
  const { email, password } = req.body;
  try {
    let user = await User.findOne({ email: typeof email === 'string' ? email.trim().toLowerCase() : '' });
    if (!user) { return res.status(400).json({ msg: 'Invalid Credentials' }); }
    if (!user.password) {
      return res.status(400).json({ msg: 'This account uses social sign-in. Please continue with its provider.' });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) { return res.status(400).json({ msg: 'Invalid Credentials' }); }
    const { token } = await createSession(res, user.id);
    res.json({ token });
  } catch (err) { console.error(err.message); res.status(500).send('Server Error'); }
});

// --- PROFILE ROUTE ---
router.get('/profile/:username', async (req, res) => {
  try {
    const escapedUsername = req.params.username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const usernameRegex = new RegExp(`^${escapedUsername}$`, 'i');
    const user = await User.findOne({ username: usernameRegex })
      .select('_id username elo wins losses draws date');
    if (!user) { return res.status(404).json({ msg: 'User not found' }); }
    const games = await Game.find({ players: user._id })
      .sort({ endDate: -1, createdAt: -1 })
      .limit(50)
      .populate('players', 'username')
      .populate('winner', 'username');
    res.json({ user, games });
  } catch (err) { console.error(err.message); res.status(500).send('Server Error'); }
});

router.put('/update-identity', auth, mutationLimiter, async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findById(req.user.id);

    if (username && username !== user.username) {
      const sixMonths = 180 * 24 * 60 * 60 * 1000;
      if (user.lastUsernameChange && (Date.now() - user.lastUsernameChange < sixMonths)) {
        return res.status(400).json({ msg: "Username can only be changed once every 6 months." });
      }
      user.username = username;
      user.lastUsernameChange = Date.now();
    }

    if (password) {
      if (typeof password !== 'string' || password.length < 10) return res.status(400).json({ msg: 'Use a password of at least 10 characters.' });
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }

    await user.save();
    res.json({ msg: "Identity updated successfully" });
  } catch (err) { res.status(500).send('Server Error'); }
});

router.put('/preferences', auth, mutationLimiter, async (req, res) => {
  const { themePreference, preferences } = req.body && typeof req.body === 'object'
    ? req.body
    : {};
  if (!['light', 'dark', 'charcoal', 'eightbit', 'system'].includes(themePreference) ||
      !preferences || typeof preferences !== 'object' || Array.isArray(preferences)) {
    return res.status(400).json({ msg: 'Invalid theme or preferences.' });
  }

  const booleanPreferences = [
    'reducedMotion', 'backgroundAnimations', 'victoryAnimation',
    'highContrast', 'largerText'
  ];
  const enumPreferences = {
    landingPage: ['dashboard', 'play', 'history'],
    defaultGameMode: ['online', 'private'],
    density: ['comfortable', 'compact'],
    boardTheme: ['green','brown','blue','walnut','slate','purple','rose','contrast'],
    pieceSet: ['classic','bold','sharp','serif'],
    backgroundTheme: ['plain','linen','wood','grid']
  };
  const cleanPreferences = {};
  for (const key of booleanPreferences) {
    if (key in preferences && typeof preferences[key] !== 'boolean') {
      return res.status(400).json({ msg: `Invalid preference: ${key}.` });
    }
    if (key in preferences) cleanPreferences[key] = preferences[key];
  }
  for (const [key, values] of Object.entries(enumPreferences)) {
    if (key in preferences && !values.includes(preferences[key])) {
      return res.status(400).json({ msg: `Invalid preference: ${key}.` });
    }
    if (key in preferences) cleanPreferences[key] = preferences[key];
  }
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: 'User not found.' });
    user.themePreference = themePreference;
    user.preferences = { ...(user.preferences || {}), ...cleanPreferences };
    await user.save();
    res.json({
      themePreference: user.themePreference,
      preferences: user.preferences
    });
  } catch (error) {
    console.error('[User Preferences Error]:', error.message);
    res.status(500).json({ msg: 'Unable to save preferences.' });
  }
});

// Membership state is kept behind an authenticated endpoint so a payment provider
// can later replace this activation step without changing the product UI.
router.get('/membership', auth, async (req, res) => {
 try {
  const user = await User.findById(req.user.id).select('membership');
  if (!user) return res.status(404).json({ msg: 'User not found.' });
  const today = new Date().toISOString().slice(0, 10);
  const usage = await ReviewUsage.findOne({ user: user._id, date: today }).lean();
  const used = usage?.count || 0;
  const isPlus = user.membership?.plan === 'plus' && user.membership?.status === 'active';
  res.json({ membership: user.membership || { plan: 'free', status: 'none' }, reviewLimit: isPlus ? null : 3, reviewsUsed: used });
 } catch (error) {
  console.error('[Membership Error]:', error.message);
  res.status(503).json({ msg: 'Unable to load membership details. Please try again.' });
 }
});


// --- LEADERBOARD ROUTE ---
router.get('/leaderboard', async (req, res) => {
    try {
        const topUsers = await User.find()
            .sort({ elo: -1 })
            .limit(10)
            .select('username elo');
        res.json(topUsers);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
