// Positions are generated and engine-checked offline; applying a board symmetry
// preserves the rules while providing varied orientations without a live search.
const { deriveState, legalMoves } = require('../engine');
const { Worker } = require('node:worker_threads');
const path = require('node:path');
const bank = require('../data/prepared-puzzles.json');

const bands = [700, 1050, 1350, 1650, 2050];
const deckByBand = new Map();
const generatedByBand = new Map();
let refillScheduled = false;
let lastRefill = 0;

function bandForRating(rating) {
  return rating < 900 ? 700 : rating < 1200 ? 1050 : rating < 1500 ? 1350 : rating < 1800 ? 1650 : 2050;
}

function transformSquare(index, symmetry) {
  let row = Math.floor(index / 3), col = index % 3;
  if (symmetry >= 4) col = 2 - col;
  for (let turn = 0; turn < symmetry % 4; turn += 1) [row, col] = [col, 2 - row];
  return row * 3 + col;
}

function transformMove(move, symmetry) {
  return transformSquare(Math.floor(move / 9), symmetry) * 9 + transformSquare(move % 9, symmetry);
}

function transformPuzzle(puzzle, symmetry) {
  return {
    ...puzzle,
    position: puzzle.position.map(move => transformMove(move, symmetry)),
    solution: transformMove(puzzle.solution, symmetry),
    alternatives: (puzzle.alternatives || []).map(move => transformMove(move, symmetry))
  };
}

const decks = Object.fromEntries(bands.map(band => [band, (bank[band] || []).flatMap(puzzle =>
  Array.from({ length: 8 }, (_, symmetry) => transformPuzzle(puzzle, symmetry))
).filter(puzzle => {
  const state = deriveState(puzzle.position);
  return state && !state.gameWinner && legalMoves(state).includes(puzzle.solution);
})]));
const dailyDecks = Object.fromEntries(bands.map(band => [band, [...decks[band]]]));

function hash(text) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

function getPreparedPuzzle(rating, dailyKey) {
  const band = bandForRating(rating);
  const deck = decks[band];
  if (!deck?.length) throw new Error('No prepared puzzles available for this difficulty.');
  if (dailyKey) {
    const dailyDeck = dailyDecks[band];
    return dailyDeck[hash(`${dailyKey}:${band}`) % dailyDeck.length];
  }
  let remaining = deckByBand.get(band);
  if (!remaining?.length) {
    remaining = Array.from(deck.keys());
    // Fisher-Yates prevents repeats until every orientation has been served.
    for (let i = remaining.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
    }
    deckByBand.set(band, remaining);
  }
  return deck[remaining.pop()];
}

// Replenish only while people are using puzzles, on an isolated worker so
// position generation does not block the live-game event loop.
function queuePuzzleRefill(rating) {
  const band = bandForRating(rating);
  if (refillScheduled || Date.now() - lastRefill < 60000 || (generatedByBand.get(band) || 0) >= 5) return;
  refillScheduled = true;
  lastRefill = Date.now();
  const timer = setTimeout(() => {
    let worker;
    try {
      worker = new Worker(path.join(__dirname, 'puzzleRefillWorker.js'), { workerData: { rating } });
    } catch (error) {
      console.warn('[Puzzle refill]', error.message);
      refillScheduled = false;
      return;
    }
    worker.unref();
    const timeout = setTimeout(() => finish(), 30000);
    timeout.unref();
    let finished = false;
    function finish(error) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      if (error) console.warn('[Puzzle refill]', error.message);
      refillScheduled = false;
      worker.terminate();
    }
    worker.once('message', ({ puzzle, error }) => {
      if (error || !puzzle) return finish(new Error(error || 'No puzzle generated'));
      const additions = Array.from({ length: 8 }, (_, symmetry) => transformPuzzle(puzzle, symmetry))
        .filter(candidate => {
          const state = deriveState(candidate.position);
          return state && !state.gameWinner && legalMoves(state).includes(candidate.solution);
        });
      if (additions.length) {
        const deck = decks[band];
        const remaining = deckByBand.get(band);
        for (const candidate of additions) {
          const index = deck.push(candidate) - 1;
          // Add new material to the back of the existing cycle, not ahead of
          // already-served positions.
          if (remaining) remaining.unshift(index);
        }
        generatedByBand.set(band, (generatedByBand.get(band) || 0) + 1);
      }
      finish();
    });
    worker.once('error', finish);
    worker.once('exit', code => { if (code !== 0) finish(new Error(`Worker exited (${code})`)); else finish(); });
  }, 1000);
  timer.unref();
}

module.exports = { getPreparedPuzzle, queuePuzzleRefill, transformMove, transformPuzzle, bandForRating };
