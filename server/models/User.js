// server/models/User.js
const mongoose = require('mongoose');
const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true, minlength: 3 },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true, match: [/.+\@.+\..+/, 'Please fill a valid email address'] },
  // Password is optional for accounts created through an OAuth provider.
  password: { type: String, minlength: 6 },
  oauthProviders: [{
    provider: { type: String, enum: ['google', 'facebook'], required: true },
    providerId: { type: String, required: true }
  }],
  elo: { type: Number, default: 1200 },
  wins: { type: Number, default: 0 },
  losses: { type: Number, default: 0 },
  draws: { type: Number, default: 0 },
  date: { type: Date, default: Date.now },
  lastUsernameChange: { type: Date, default: null }, 
  themePreference: { type: String, default: 'dark' },
  preferences: { type: mongoose.Schema.Types.Mixed, default: {} },
  puzzleRating: { type: Number, default: 1200 },
  membership: {
    plan: { type: String, enum: ['free', 'plus'], default: 'free' },
    status: { type: String, enum: ['active', 'cancelled', 'none'], default: 'none' },
    startedAt: { type: Date, default: null }
  },
  reviewUsage: {
    date: { type: String, default: null },
    count: { type: Number, default: 0 }
  }
});
module.exports = mongoose.model('User', UserSchema);
