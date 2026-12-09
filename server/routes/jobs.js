const express = require('express');
const auth = require('../middleware/auth');
const EngineJob = require('../models/EngineJob');
const Game = require('../models/Game');
const router = express.Router();
router.get('/:id([0-9a-fA-F]{24})', auth, async (req, res) => {
  const job = await EngineJob.findById(req.params.id).select('status result error createdAt completedAt game');
  if (!job) return res.status(404).json({ msg: 'Analysis job not found.' });
  const game = await Game.findOne({ _id: job.game, players: req.user.id }).select('_id');
  if (!game) return res.status(403).json({ msg: 'Analysis job is not available to this account.' });
  res.json(job);
});
module.exports = router;
