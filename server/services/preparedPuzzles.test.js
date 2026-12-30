const test = require('node:test');
const assert = require('node:assert/strict');
const { deriveState, legalMoves } = require('../engine');
const bank = require('../data/prepared-puzzles.json');
const { getPreparedPuzzle, transformPuzzle, bandForRating } = require('./preparedPuzzles');

test('prepared puzzle positions and their symmetrical solutions remain legal', () => {
  for (const puzzles of Object.values(bank)) {
    assert.ok(puzzles.length >= 3);
    for (const puzzle of puzzles) {
      for (let symmetry = 0; symmetry < 8; symmetry += 1) {
        const transformed = transformPuzzle(puzzle, symmetry);
        const state = deriveState(transformed.position);
        assert.ok(state && !state.gameWinner, 'position must be a valid unfinished game');
        assert.ok(legalMoves(state).includes(transformed.solution), 'solution must be legal');
        assert.ok(transformed.alternatives.every(move => legalMoves(state).includes(move)));
      }
    }
  }
});

test('daily puzzles are stable and rating bands match the difficulty thresholds', () => {
  assert.equal(bandForRating(899), 700);
  assert.equal(bandForRating(900), 1050);
  assert.equal(bandForRating(1200), 1350);
  assert.equal(bandForRating(1500), 1650);
  assert.equal(bandForRating(1800), 2050);
  assert.deepEqual(getPreparedPuzzle(1200, '2026-12-30'), getPreparedPuzzle(1200, '2026-12-30'));
});

test('practice puzzles do not repeat a position until their band deck is exhausted', () => {
  const count = bank[1350].length * 8;
  const positions = new Set();
  for (let i = 0; i < count; i += 1) positions.add(JSON.stringify(getPreparedPuzzle(1200).position));
  assert.equal(positions.size, count);
});
