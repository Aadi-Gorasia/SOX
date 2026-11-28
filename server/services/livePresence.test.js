const test = require('node:test');
const assert = require('node:assert/strict');
const { preparePresence, RETENTION_MS } = require('./livePresence');

const now = RETENTION_MS * 2;
const presence = (userId, nodeId = 'up', seenAt = now) => ({userId, nodeId, seenAt});
const options = extra => ({event: 'tick', nodeId: 'up', liveNodes: new Set(['up']), now, ...extra});

test('reconnect at capacity replaces ownership and rebinds both queue types', () => {
  const state = {
    presence: {old: presence('user'), other: presence('other')},
    waitingPlayers: [['5+0', [{socketId: 'old', preferredSymbol: 'O'}]]],
    tournamentQueue: [{socketId: 'old', user: {id: 'user'}}]
  };
  preparePresence(state, options({event: 'connect', socket: {id: 'new', userId: 'user'}, limit: 2}));
  assert.deepEqual(Object.keys(state.presence).sort(), ['new', 'other']);
  assert.equal(state.waitingPlayers[0][1][0].socketId, 'new');
  assert.equal(state.waitingPlayers[0][1][0].preferredSymbol, 'O');
  assert.equal(state.tournamentQueue[0].socketId, 'new');
});

test('expired offline entries release capacity and leave no orphaned queues', () => {
  const state = {
    presence: {stale: presence('stale', 'dead', 0)},
    waitingPlayers: [['5+0', [{socketId: 'stale'}]]],
    tournamentQueue: [{socketId: 'stale'}],
    games: [['match', {id: 'match'}]], activeUserGames: [['stale', 'match']]
  };
  preparePresence(state, options({event: 'connect', socket: {id: 'new', userId: 'new'}, limit: 1}));
  assert.deepEqual(state.waitingPlayers, []);
  assert.deepEqual(state.tournamentQueue, []);
  assert.deepEqual(state.games, [['match', {id: 'match'}]]);
  assert.deepEqual(state.activeUserGames, [['stale', 'match']]);
});

test('short outages preserve queues and old connections on a live node do not expire', () => {
  const state = {
    presence: {offline: presence('offline', 'dead'), online: presence('online', 'up', 0)},
    waitingPlayers: [['5+0', [{socketId: 'offline'}, {socketId: 'online'}]]]
  };
  preparePresence(state, options());
  assert.equal(state.waitingPlayers[0][1].length, 2);
  assert.equal(Object.keys(state.presence).length, 2);
});

test('a new user is rejected at capacity', () => {
  const state = {presence: {other: presence('other')}};
  assert.throws(() => preparePresence(state, options({event: 'connect', socket: {id: 'new', userId: 'new'}, limit: 1})), /capacity/);
});

test('legacy replacement entries follow the newest socket', () => {
  const state = {
    presence: {old: {...presence('user'), replacedBy: 'middle'}, middle: presence('user')},
    tournamentQueue: [{socketId: 'old', user: {id: 'user'}}]
  };
  preparePresence(state, options({event: 'connect', socket: {id: 'new', userId: 'user'}}));
  assert.equal(state.tournamentQueue[0].socketId, 'new');
  assert.deepEqual(Object.keys(state.presence), ['new']);
});
