const mongoose = require('mongoose');
const EngineJobSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  kind: { type: String, enum: ['review'], required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  game: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', required: true },
  status: { type: String, enum: ['queued', 'running', 'completed', 'failed'], default: 'queued', index: true },
  usage: { type: mongoose.Schema.Types.ObjectId, ref: 'ReviewUsage', default: null },
  result: { type: mongoose.Schema.Types.Mixed, default: null },
  error: { type: String, default: null },
  startedAt: Date,
  completedAt: Date
}, { timestamps: true });
module.exports = mongoose.model('EngineJob', EngineJobSchema);
