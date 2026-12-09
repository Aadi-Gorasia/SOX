const EngineJob = require('../models/EngineJob');
const Game = require('../models/Game');
const ReviewUsage = require('../models/ReviewUsage');
const { annotateGame, buildReviewSummary, ENGINE_VERSION } = require('./engineService');

let timer;
async function processOne() {
  const job = await EngineJob.findOneAndUpdate({ status: 'queued' }, { $set: { status: 'running', startedAt: new Date() } }, { new: true, sort: { createdAt: 1 } });
  if (!job) return;
  try {
    const game = await Game.findById(job.game);
    if (!game) throw Error('Game no longer exists');
    const annotations = await annotateGame(game.moves, 3500);
    const reviewSummary = buildReviewSummary(annotations);
    game.annotations = annotations; game.reviewSummary = reviewSummary; game.reviewedAt = new Date();
    await game.save();
    job.status = 'completed'; job.completedAt = new Date(); job.result = { gameId: String(game._id), engineVersion: ENGINE_VERSION };
    await job.save();
  } catch (error) {
    if (job.usage) await ReviewUsage.updateOne({ _id: job.usage, count: { $gt: 0 } }, { $inc: { count: -1 } });
    job.status = 'failed'; job.completedAt = new Date(); job.error = 'Analysis could not be completed.';
    await job.save();
  }
}
function startEngineJobs() { timer = setInterval(() => processOne().catch(error => console.error('[Engine job]', error.message)), 500); timer.unref(); }
function stopEngineJobs() { clearInterval(timer); }
module.exports = { startEngineJobs, stopEngineJobs, processOne };
