const mongoose = require('mongoose');
const Game = require('../models/Game');
const User = require('../models/User');
const { getPotentialChanges } = require('./eloService');

// The unique match key and all writes participate in the same transaction.
async function settleGame(game, result, session) {
  if (!session) return mongoose.connection.transaction(s => settleGame(game, result, s));
  if (!['X', 'O', 'D'].includes(result.winner)) throw Error('Invalid game result');
  const existing = await Game.findOne({ liveMatchId: game.id }).session(session);
  if (existing) return { savedGameId: String(existing._id), ratingChanges: existing.ratingChanges };
  const ids = game.playerDetails.map(p => p.id);
  const ratingChanges = [];
  if (game.rated !== false) {
    const players = [];
    for (const id of ids) {
      const user = await User.findById(id).session(session);
      if (!user) throw Error('Settlement player missing');
      players.push(user);
    }
    const before = players.map(p => p.elo);
    for (let i = 0; i < 2; i++) {
      const outcome = result.winner === 'D' ? 'draw' : result.winner === (i === 0 ? 'X' : 'O') ? 'win' : 'loss';
      const change = getPotentialChanges(before[i], before[1 - i])[outcome];
      players[i].elo = before[i] + change;
      players[i][{win:'wins',loss:'losses',draw:'draws'}[outcome]]++;
      await players[i].save({ session });
      ratingChanges.push({ player: ids[i], before: before[i], after: players[i].elo, change });
    }
  }
  const record = new Game({ liveMatchId: game.id, rated: game.rated !== false,
    players: ids, winner: result.winner === 'D' ? null : ids[result.winner === 'X' ? 0 : 1],
    status: result.winner === 'D' ? 'DRAW' : 'COMPLETED',
    timeControl: `${game.timeControl.base / 60000}+${game.timeControl.increment / 1000}`,
    moves: game.engineMoves || [], ratingChanges, endDate: new Date() });
  await record.save({ session });
  return { savedGameId: String(record._id), ratingChanges };
}
module.exports = { settleGame };
