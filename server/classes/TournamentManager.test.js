const assert = require('node:assert/strict');
const test = require('node:test');
const TournamentManager = require('./TournamentManager');

test('a tournament reserves its entrants between rounds and releases them on completion', () => {
  const manager = new TournamentManager({}, {pendingUserGames: new Set(), getActiveGameId: () => null});
  const bracket = {status: 'ACTIVE', players: [{id: 'finalist'}]};
  manager.tournaments.set('tournament', bracket);
  assert.throws(() => manager.assertAvailable('finalist'), /active tournament/);
  assert.throws(() => manager.joinQueue({userId: 'finalist'}, {id: 'finalist'}), /active tournament/);
  assert.doesNotThrow(() => manager.assertAvailable('other'));
  bracket.status = 'COMPLETED';
  assert.doesNotThrow(() => manager.assertAvailable('finalist'));
});

test('entering a tournament cancels ordinary matchmaking', () => {
  const cancelled = [];
  const manager = new TournamentManager({}, {
    pendingUserGames: new Set(), getActiveGameId: () => null,
    cancelMatchmaking: socket => cancelled.push(socket.userId)
  });
  manager.joinQueue({id: 'socket', userId: 'player', emit() {}}, {id: 'player'});
  assert.deepEqual(cancelled, ['player']);
  assert.equal(manager.queue.length, 1);
});

test('a completed tournament match advances its winner through the bracket', async () => {
  const users = new Map();
  const games = [];
  let gameNumber = 0;
  const gameManager = {
    pendingUserGames: new Set(),
    getActiveGameId: () => null,
    async createTournamentGame(player1Id, player2Id) {
      const game = {
        id: `game-${++gameNumber}`,
        playerDetails: [users.get(player1Id), users.get(player2Id)],
        boardWinners: Array(9).fill(null),
        playerTimes: [300000, 300000]
      };
      games.push(game);
      return game;
    }
  };
  const io = { to: () => ({ emit: () => {} }) };
  const tournamentManager = new TournamentManager(io, gameManager);

  for (let index = 1; index <= 4; index += 1) {
    const user = { id: `user-${index}`, username: `Player ${index}` };
    users.set(user.id, user);
    tournamentManager.joinQueue({
      id: `socket-${index}`,
      userId: user.id,
      join: () => {},
      emit: () => {}
    }, user);
  }
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(tournamentManager.tournaments.size, 1);
  const tournament = [...tournamentManager.tournaments.values()][0];
  assert.equal(games.length, 2);

  await gameManager.onGameEnded(games[0], { winner: 'X' });
  assert.equal(tournament.rounds[1][0].p1.id, games[0].playerDetails[0].id);
  await gameManager.onGameEnded(games[1], { winner: 'X' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(games.length, 3);

  await gameManager.onGameEnded(games[2], { winner: 'O' });
  assert.equal(tournament.status, 'COMPLETED');
  assert.equal(tournament.rounds[1][0].winner.id, games[2].playerDetails[1].id);
});

test('players with an active game cannot enter the tournament queue', () => {
  const gameManager = {
    pendingUserGames: new Set(),
    getActiveGameId: () => 'active-game'
  };
  const tournamentManager = new TournamentManager(
    { to: () => ({ emit: () => {} }) },
    gameManager
  );

  assert.throws(() => tournamentManager.joinQueue({
    id: 'socket',
    userId: 'user'
  }, {
    id: 'user',
    username: 'Player'
  }), /Finish your active game/);
});

test('offline queued entrants wait while four connected entrants can start', async () => {
  const games = [];
  const manager = new TournamentManager({to: () => ({emit() {}})}, {
    pendingUserGames: new Set(), getActiveGameId: () => null,
    async createTournamentGame(a, b) {
      const game = {id: `game-${games.length}`, playerDetails: [{id: a}, {id: b}]};
      games.push(game);
      return game;
    }
  });
  const entrant = (id, disconnected) => ({
    socket: {id, userId: id, disconnected, emit() {}, join() {}}, user: {id}
  });
  manager.queue = [entrant('offline', true), ...['a', 'b', 'c'].map(id => entrant(id, false))];
  await manager.startTournament();
  assert.equal(manager.tournaments.size, 0);
  manager.queue.push(entrant('d', false));
  await manager.startTournament();
  assert.equal(manager.tournaments.size, 1);
  assert.deepEqual([...manager.tournaments.values()][0].players.map(p => p.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(manager.queue.map(p => p.user.id), ['offline']);
  assert.equal(games.length, 2);
});

test('a full server preserves the tournament queue and resumes when capacity frees', async () => {
  const games = new Map([['occupied', {id: 'occupied', gameWinner: null}]]);
  const gm = {games, maxLiveGames: 2, pendingUserGames: new Set(), getActiveGameId: () => null,
    async createTournamentGame(a, b) { return {id: `${a}-${b}`}; }
  };
  const manager = new TournamentManager({to: () => ({emit() {}})}, gm);
  manager.queue = ['a', 'b', 'c', 'd'].map(id => ({user: {id}, socket: {id, emit() {}, join() {}}}));
  await manager.startTournament();
  assert.equal(manager.queue.length, 4);
  assert.equal(manager.tournaments.size, 0);
  games.get('occupied').gameWinner = 'X';
  await manager.startTournament();
  assert.equal(manager.queue.length, 0);
  assert.equal(manager.tournaments.size, 1);
});
