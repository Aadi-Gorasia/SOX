const mongoose = require('mongoose');

const DailyPuzzleSchema = new mongoose.Schema({
  date: { type: String, required: true },
  ratingBand: { type: Number, required: true },
  puzzle: { type: mongoose.Schema.Types.Mixed, required: true }
}, { timestamps: true });
DailyPuzzleSchema.index({ date: 1, ratingBand: 1 }, { unique: true });
module.exports = mongoose.model('DailyPuzzle', DailyPuzzleSchema);
