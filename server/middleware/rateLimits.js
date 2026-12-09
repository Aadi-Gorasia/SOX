const rateLimit = require('express-rate-limit');

const json = message => (_req, res) => res.status(429).json({ msg: message });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, handler: json('Too many sign-in attempts. Please wait before trying again.') });
const engineLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, handler: json('Analysis capacity is temporarily unavailable. Please try again later.') });
const mutationLimiter = rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false, handler: json('Too many requests. Please slow down.') });
module.exports = { authLimiter, engineLimiter, mutationLimiter };
