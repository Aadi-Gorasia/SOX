// server/middleware/auth.js
const jwt = require('jsonwebtoken');
const Session = require('../models/Session');

module.exports = async function(req, res, next) {
  const token = req.header('x-auth-token');
  if (!token) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type !== 'access' || !decoded.sid) return res.status(401).json({ msg: 'Session is not valid' });
    const session = await Session.exists({ _id: decoded.sid, user: decoded.user?.id, revokedAt: null, expiresAt: { $gt: new Date() } });
    if (!session) return res.status(401).json({ msg: 'Session is not valid' });
    req.user = decoded.user;
    req.sessionId = decoded.sid;
    next();
  } catch (err) {
    res.status(401).json({ msg: 'Token is not valid' });
  }
};
