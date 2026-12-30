/**
 * Ultimate Tic-Tac-Toe search engine used by hints, reviews, and training.
 * Positions are derived through the shared engine rules.
 */
const ENGINE_VERSION = 'sox-search-3';
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const { WIN_LINES } = require('../engine/constants');
const { explainAnalysis, coachReport } = require('./coachService');
const { localInfo } = require('../engine/evaluation');
const { globalWinner } = require('../engine/state');
const { searchAsync } = require('../engine/asyncSearch');
const {
  other,
  emptyState,
  legalMoves,
  applyMove,
  deriveState,
  evaluateState
} = require('../engine');

function microThreats(board, player) {
  let total = 0;
  for (const [a, b, c] of WIN_LINES) {
    const line = [board[a], board[b], board[c]];
    if (line.filter(mark => mark === player).length === 2 && line.filter(mark => mark === null).length === 1) total += 1;
  }
  return total;
}

function scoreMove(state, move) {
  const player = state.turn;
  const opponent = other(player);
  const macro = Math.floor(move / 9);
  const cell = move % 9;
  const before = state.boards[macro];
  const next = applyMove(state, move);
  const previousForks = countMacroForks(state, player);
  const nextForks = countMacroForks(next, player);
  const capturesSector = next.winners[macro] === player && state.winners[macro] !== player;
  const createsMacroFork = nextForks >= 2 && nextForks > previousForks;
  const remainingOpponentThreats = microThreats(next.boards[macro], opponent);
  const blockedThreats = microThreats(before, opponent) - remainingOpponentThreats;
  let score = 0;
  let theme = 'Sector control';

  if (next.gameWinner === player) {
    score += 10000;
    theme = 'Macro checkmate';
  }
  if (capturesSector) {
    score += 950;
    theme = 'Capture a sector';
  }
  if (createsMacroFork) {
    score += 1300;
    theme = 'Create a macro fork';
  }
  if (blockedThreats > 0) {
    score += 240 * blockedThreats;
    theme = 'Block the threat';
  }
  if (cell === 4) score += 60;
  if ([0, 2, 6, 8].includes(cell)) score += 35;
  if (next.activeBoard === null) score -= 75;
  if (next.activeBoard !== null) {
    const forcedBoard = next.boards[next.activeBoard];
    const ownThreats = microThreats(forcedBoard, player);
    const theirThreats = microThreats(forcedBoard, opponent);
    score += ownThreats * 90 - theirThreats * 65;
    if (ownThreats) theme = 'Forced vector';
  }

  const replies = legalMoves(next);
  const sectorCaptures = replies.filter(reply => localInfo(next.boards[Math.floor(reply / 9)])[opponent].wins & (1 << (reply % 9)));
  const allowsMacroWin = sectorCaptures.some(reply => {
    const winners = [...next.winners]; winners[Math.floor(reply / 9)] = opponent;
    return globalWinner(winners) === opponent;
  });
  const threatWinners = [...state.winners]; threatWinners[macro] = opponent;
  const blocksMacroThreat = blockedThreats > 0 && globalWinner(threatWinners) === opponent;
  if (next.gameWinner === player) theme = 'Macro checkmate';
  return {
    score,
    theme,
    winsGame: next.gameWinner === player,
    capturesSector,
    createsMacroFork,
    allowsSectorCapture: sectorCaptures.length > 0,
    allowsMacroWin, blocksMacroThreat,
    givesFreeChoice: next.activeBoard === null && !next.gameWinner,
    destination: next.activeBoard
  };
}

function countMacroForks(state, player) {
  const threats = new Set();
  for (const line of WIN_LINES) {
    if (line.filter(i => state.winners[i] === player).length === 2) {
      const target = line.find(i => state.winners[i] === null);
      if (target !== undefined) threats.add(target);
    }
  }
  return threats.size;
}

function evaluatePosition(positionSequence = []) {
  const state = deriveState(positionSequence);
  if (!state) return null;
  return evaluateState(state);
}

async function getBestMove(positionSequence = [], difficultyRating = 1500, options = {}) {
  const state = deriveState(positionSequence);
  if (!state) return { bestMove: -1, score: 0, theme: 'Invalid position' };
  const nodeLimit = options.nodeLimit ?? (
    difficultyRating < 900 ? 10000
      : difficultyRating < 1500 ? 30000
        : difficultyRating < 2200 ? 60000 : 120000
  );
  const search = await searchAsync(state, {
    maxDepth: options.maxDepth ?? 16,
    nodeLimit,
    timeLimitMs: options.timeLimitMs ?? 1000,
    tacticalDepth: options.tacticalDepth ?? 2,
    bestOnly: Boolean(options.bestOnly)
  });
  if (!search.moveScores.length) return { bestMove: -1, score: 0, theme: 'No legal moves' };
  const candidates = search.moveScores.map(result => ({
    ...scoreMove(state, result.move),
    move: result.move,
    score: result.score,
    scoreBound: result.scoreBound ?? 'exact'
  }));
  const bestCandidate = candidates.find(candidate => candidate.move === search.bestMove) || candidates[0];
  const bestScore = bestCandidate.score;
  return {
    bestMove: bestCandidate.move,
    score: bestScore,
    theme: bestCandidate.theme,
    alternatives: candidates.filter(candidate => candidate.move !== bestCandidate.move).slice(0, 3).map(candidate => candidate.move),
    moveScores: candidates.map(candidate => ({
      move: candidate.move,
      score: candidate.score,
      scoreBound: candidate.scoreBound,
      theme: candidate.theme,
      winsGame: candidate.winsGame,
      capturesSector: candidate.capturesSector,
      createsMacroFork: candidate.createsMacroFork,
      allowsSectorCapture: candidate.allowsSectorCapture,
      allowsMacroWin: candidate.allowsMacroWin,
      blocksMacroThreat: candidate.blocksMacroThreat,
      givesFreeChoice: candidate.givesFreeChoice,
      destination: candidate.destination
    })),
    acceptableMoves: candidates
      .filter(candidate => (search.depth > 0 || search.solved) && candidate.scoreBound === 'exact' && bestScore - candidate.score <= 5)
      .map(candidate => candidate.move),
    margin: options.bestOnly ? null : candidates.length > 1
      ? bestScore - Math.max(...candidates.filter(candidate => candidate.move !== bestCandidate.move).map(candidate => candidate.score))
      : bestScore,
    searchDepth: search.depth,
    nodesSearched: search.nodes,
    principalVariation: search.principalVariation,
    solved: search.solved,
    mateInPlies: search.mateInPlies,
    analysisTimeMs: search.elapsedMs,
    analysisComplete: search.depth > 0 || search.solved,
    engineVersion: ENGINE_VERSION,
    scoreType: search.scoreType
  };
}

function difficultyForRating(rating) {
  if (rating < 900) return { label: 'Beginner', minPlies: 7, maxPlies: 13, band: '900' };
  if (rating < 1200) return { label: 'Developing', minPlies: 12, maxPlies: 20, band: '1200' };
  if (rating < 1500) return { label: 'Intermediate', minPlies: 18, maxPlies: 29, band: '1500' };
  if (rating < 1800) return { label: 'Advanced', minPlies: 26, maxPlies: 40, band: '1800' };
  return { label: 'Expert', minPlies: 34, maxPlies: 52, band: '2200' };
}

function weightedRandomMove(state, rating) {
  const moves = legalMoves(state);
  if (!moves.length) return null;
  const ranked = moves.map(move => ({ move, ...scoreMove(state, move) })).sort((a, b) => b.score - a.score);
  // Natural-looking games: lower skill makes more varied moves; advanced games
  // still include inaccuracies to create tactical opportunities.
  const spread = rating < 1200 ? Math.min(8, ranked.length) : rating < 1700 ? Math.min(5, ranked.length) : Math.min(3, ranked.length);
  return ranked[Math.floor(Math.random() * spread)].move;
}

async function generateAdaptivePuzzle(rating = 1200) {
  const normalizedRating = clamp(Math.round(rating / 25) * 25, 400, 2600);
  const difficulty = difficultyForRating(normalizedRating);
  const minimumTacticalScore = normalizedRating < 900 ? 150
    : normalizedRating < 1500 ? 200
      : normalizedRating < 1800 ? 240 : 300;

  for (let attempt = 0; attempt < 60; attempt += 1) {
    let state = emptyState();
    const position = [];
    const length = difficulty.minPlies + Math.floor(Math.random() * (difficulty.maxPlies - difficulty.minPlies + 1));
    for (let ply = 0; ply < length && !state.gameWinner; ply += 1) {
      const move = weightedRandomMove(state, normalizedRating);
      if (move === null) break;
      position.push(move);
      state = applyMove(state, move);
    }
    if (state.gameWinner || legalMoves(state).length < 2) continue;
    // eslint-disable-next-line no-await-in-loop
    const evaluation = await getBestMove(position, normalizedRating);
    if (evaluation.bestMove < 0 || !evaluation.analysisComplete) continue;
    if (evaluation.score < minimumTacticalScore || evaluation.theme === 'Sector control') continue;
    return {
      difficulty: difficulty.label,
      difficultyRating: normalizedRating,
      theme: evaluation.theme,
      position,
      solution: evaluation.bestMove,
      score: evaluation.score,
      alternatives: evaluation.alternatives,
      moveNumber: position.length
    };
  }
  throw new Error('Unable to create a legal tactical position. Please retry.');
}

async function checkPuzzleAnswer(position = [], answer = -1, rating = 1500) {
  if (!Array.isArray(position) || position.length > 81 ||
      position.some(move => !Number.isInteger(move) || move < 0 || move > 80) ||
      !Number.isInteger(answer) || answer < 0 || answer > 80) {
    return { correct: false, bestMove: -1, score: 0 };
  }

  const state = deriveState(position);
  if (!state || !legalMoves(state).includes(answer)) {
    return { correct: false, bestMove: -1, score: 0, invalid: true };
  }
  const evaluation = await getBestMove(position, rating);
  if (!evaluation.analysisComplete || evaluation.bestMove < 0) {
    return { correct: false, bestMove: -1, analysisComplete: false };
  }
  const best = evaluation.moveScores.find(candidate => candidate.move === evaluation.bestMove);
  const played = evaluation.moveScores.find(candidate => candidate.move === answer);
  return {
    correct: evaluation.analysisComplete && evaluation.acceptableMoves?.includes(answer) || false,
    bestMove: evaluation.bestMove,
    score: evaluation.score,
    theme: evaluation.theme,
    acceptableMoves: evaluation.acceptableMoves || [],
    analysisComplete: true,
    searchDepth: evaluation.searchDepth,
    played: played || null,
    best: best || null
  };
}

async function annotateGame(moves = [], evaluationElo = 3500) {
  const annotations = [];
  const runningSequence = [];
  for (let i = 0; i < moves.length; i += 1) {
    const movePlayed = typeof moves[i] === 'number' ? moves[i] : moves[i].idx;
    const evaluation = await getBestMove(runningSequence, evaluationElo, { nodeLimit: 30000, timeLimitMs: 500 });
    const played = evaluation.moveScores?.find(candidate =>
      candidate.move === movePlayed
    );
    const best = evaluation.moveScores?.find(candidate =>
      candidate.move === evaluation.bestMove
    );
    const regret = played
      ? Math.max(0, evaluation.score - played.score)
      : null;
    const wasOptimal = evaluation.acceptableMoves?.includes(movePlayed) || false;
    const nextState = deriveState(runningSequence);
    const nextMoveState = nextState && applyMove(nextState, movePlayed);
    const missedImmediateWin = Boolean(best?.winsGame && !played?.winsGame);
    const quality = evaluation.analysisComplete === false
      ? { code: 'unrated', ...MOVE_QUALITY.unrated }
      : classifyMove({
      played,
      best,
      regret,
      wasOptimal,
      missedImmediateWin,
      alternatives: evaluation.moveScores?.filter(candidate => candidate.move !== movePlayed)
    });
    const recommendation = formatMove(evaluation.bestMove);
    const explanation = explainAnalysis({ played, best, quality: quality.code, regret,
      moveNumber: i + 1, side: i % 2, depth: evaluation.searchDepth });
    const moverSign = i % 2 === 0 ? 1 : -1;
    const positionEvaluation = evaluation.analysisComplete ? moverSign * evaluation.score : null;
    const positionEvaluationAfter = evaluation.analysisComplete && played ? moverSign * played.score : null;
    annotations.push({
      moveNumber: i + 1,
      idx: movePlayed,
      side: typeof moves[i] === 'number'
        ? i % 2
        : moves[i].side ?? i % 2,
      bestMove: evaluation.bestMove,
      playedMove: movePlayed,
      optimalMove: evaluation.bestMove,
      positionStateBefore: [...runningSequence],
      wasOptimal,
      quality: quality.code,
      qualityLabel: quality.label,
      explanation,
      recommendation: missedImmediateWin
        ? `${recommendation} would have won the macro game.`
        : recommendation === 'No legal move'
          ? 'No legal alternative was available.'
          : `Try ${recommendation} instead. ${evaluation.theme}.`,
      theme: evaluation.theme,
      positionEvaluation,
      positionEvaluationAfter,
      positionalScore: played?.score ?? null,
      score: played?.score ?? null,
      scoreBefore: evaluation.score,
      delta: regret === null ? null : -regret,
      regret,
      brilliant: quality.code === 'brilliant',
      great: quality.code === 'great',
      blunder: quality.code === 'blunder',
      mistake: quality.code === 'mistake',
      inaccuracy: quality.code === 'inaccuracy',
      isEnginePick: wasOptimal,
      mateIn: evaluation.mateInPlies ?? null,
      searchDepth: evaluation.searchDepth,
      nodesSearched: evaluation.nodesSearched,
      principalVariation: evaluation.principalVariation,
      solved: Boolean(evaluation.solved),
      analysisComplete: Boolean(evaluation.analysisComplete),
      moveWinsGame: Boolean(played?.winsGame),
      moveCapturesSector: Boolean(played?.capturesSector),
      createsMacroFork: Boolean(played?.createsMacroFork),
      allowsMacroWin: Boolean(played?.allowsMacroWin),
      givesFreeChoice: Boolean(played?.givesFreeChoice),
      nextPositionValid: Boolean(nextMoveState)
    });
    runningSequence.push(movePlayed);
  }
  return annotations;
}

const MOVE_QUALITY = {
  brilliant: { label: 'Brilliant', points: 100 },
  great: { label: 'Great', points: 98 },
  best: { label: 'Best', points: 96 },
  excellent: { label: 'Excellent', points: 91 },
  good: { label: 'Good', points: 84 },
  fine: { label: 'Okay', points: 74 },
  textbook: { label: 'Textbook', points: 96 },
  inaccuracy: { label: 'Inaccuracy', points: 58 },
  mistake: { label: 'Mistake', points: 32 },
  blunder: { label: 'Blunder', points: 10 },
  miss: { label: 'Miss', points: 0 },
  unrated: { label: 'Unrated', points: null }
};

function classifyMove({ played, best, regret, wasOptimal, missedImmediateWin, alternatives = [] }) {
  if (!played) return { code: 'unrated', ...MOVE_QUALITY.unrated };
  if (missedImmediateWin) return { code: 'miss', ...MOVE_QUALITY.miss };
  const uniqueWin = played.score >= 99000 && alternatives.length > 0 && alternatives.every(m => m.score <= -99000);
  const onlyDefense = played.score > -99000 && alternatives.length > 0 && alternatives.every(m => m.score <= -99000);
  if (regret === 0 && uniqueWin && !played.winsGame && played.allowsSectorCapture) {
    return { code: 'brilliant', ...MOVE_QUALITY.brilliant };
  }
  if (regret === 0 && !played.winsGame && (uniqueWin || onlyDefense)) {
    return { code: 'great', ...MOVE_QUALITY.great };
  }
  if (regret <= 5 && (played.winsGame || played.blocksMacroThreat)) return { code: 'textbook', ...MOVE_QUALITY.textbook };
  if (wasOptimal || (best && regret === 0)) return { code: 'best', ...MOVE_QUALITY.best };
  if (regret <= 25) return { code: 'excellent', ...MOVE_QUALITY.excellent };
  if (regret <= 70) return { code: 'good', ...MOVE_QUALITY.good };
  if (regret <= 130) return { code: 'fine', ...MOVE_QUALITY.fine };
  if (regret <= 250) return { code: 'inaccuracy', ...MOVE_QUALITY.inaccuracy };
  if (regret <= 500) return { code: 'mistake', ...MOVE_QUALITY.mistake };
  return { code: 'blunder', ...MOVE_QUALITY.blunder };
}

function formatMove(move) {
  if (!Number.isInteger(move) || move < 0 || move > 80) return 'No legal move';
  const macro = Math.floor(move / 9);
  const cell = move % 9;
  const macroName = `${String.fromCharCode(65 + (macro % 3))}${Math.floor(macro / 3) + 1}`;
  const cellName = [
    'top-left', 'top-center', 'top-right',
    'middle-left', 'center', 'middle-right',
    'bottom-left', 'bottom-center', 'bottom-right'
  ][cell];
  return `${macroName} · ${cellName}`;
}


function buildReviewSummary(annotations = []) {
  if (!annotations.length) {
    return {
      engineVersion: ENGINE_VERSION,
      accuracy: 0,
      tacticalMissesCount: 0,
      blunders: [],
      mistakes: [],
      inaccuracies: []
    };
  }

  const qualityCounts = Object.fromEntries(
    Object.keys(MOVE_QUALITY).map(code => [code, 0])
  );
  annotations.forEach(annotation => {
    const code = annotation.quality ??
      ((annotation.wasOptimal ?? annotation.isEnginePick) ? 'best' :
        annotation.blunder ? 'blunder' :
          annotation.mistake ? 'mistake' :
            annotation.inaccuracy ? 'inaccuracy' : 'good');
    if (Object.hasOwn(qualityCounts, code)) qualityCounts[code] += 1;
  });
  const qualityCodeFor = annotation => annotation.quality ??
    ((annotation.wasOptimal ?? annotation.isEnginePick) ? 'best' :
      annotation.blunder ? 'blunder' :
        annotation.mistake ? 'mistake' :
          annotation.inaccuracy ? 'inaccuracy' : 'good');
  const summarize = entries => {
    const qualityCounts = Object.fromEntries(
          Object.keys(MOVE_QUALITY).map(code => [code, 0])
    );
    entries.forEach(annotation => {
          const code = qualityCodeFor(annotation);
          if (Object.hasOwn(qualityCounts, code)) qualityCounts[code] += 1;
    });
    const rated = entries.filter(annotation =>
          MOVE_QUALITY[qualityCodeFor(annotation)]?.points != null
    );
    const accuracy = rated.length
          ? Math.round(rated.reduce((sum, annotation) =>
            sum + (MOVE_QUALITY[qualityCodeFor(annotation)]?.points ?? 0), 0
          ) / rated.length)
          : 0;
    return { accuracy, qualityCounts, movesReviewed: entries.length };
  };
  const sideSummaries = {
    X: summarize(annotations.filter((annotation, index) =>
          (annotation.side ?? index % 2) === 0
    )),
    O: summarize(annotations.filter((annotation, index) =>
          (annotation.side ?? index % 2) === 1
    ))
  };
  const rated = annotations.filter(annotation =>
    MOVE_QUALITY[qualityCodeFor(annotation)]?.points != null
  );
  const accuracy = rated.length
    ? Math.round(rated.reduce((sum, annotation) => {
      return sum + (MOVE_QUALITY[qualityCodeFor(annotation)]?.points ?? 0);
    }, 0) / rated.length)
    : 0;
  const optimalCount = qualityCounts.best + qualityCounts.textbook + qualityCounts.great + qualityCounts.brilliant;
  return {
    accuracy,
    tacticalMissesCount: annotations.length - optimalCount,
    qualityCounts,
    movesReviewed: annotations.length,
    sideSummaries,
    brilliantMoves: annotations.filter(annotation => annotation.quality === 'brilliant').map(annotation => annotation.moveNumber),
    greatMoves: annotations.filter(annotation => annotation.quality === 'great').map(annotation => annotation.moveNumber),
    blunders: annotations.filter(annotation => annotation.blunder).map(annotation => annotation.moveNumber),
    mistakes: annotations.filter(annotation => annotation.mistake).map(annotation => annotation.moveNumber),
    inaccuracies: annotations.filter(annotation => annotation.inaccuracy).map(annotation => annotation.moveNumber),
    coaching: { X: coachReport(annotations, 0), O: coachReport(annotations, 1) },
    engineVersion: ENGINE_VERSION,
    compiledAtTimestamp: new Date().toISOString()
  };
}

function generatePuzzlesFromAnnotations(moves = [], annotations = []) {
  return annotations.filter(annotation =>
    !(annotation.wasOptimal ?? annotation.isEnginePick) &&
    (annotation.positionStateBefore?.length ?? 0) >= 4
  )
    .slice(0, 8)
    .map((annotation, index) => ({
      difficulty: index > 4 ? 'Advanced' : index > 1 ? 'Intermediate' : 'Developing',
      moveNumber: annotation.moveNumber,
      position: annotation.positionStateBefore,
      solution: annotation.bestMove ?? annotation.optimalMove,
      theme: 'Tactical improvement'
    }));
}

module.exports = {
  ENGINE_VERSION,
  getBestMove,
  evaluatePosition,
  checkPuzzleAnswer,
  annotateGame,
  buildReviewSummary,
  classifyMove,
  generatePuzzlesFromAnnotations,
  generateAdaptivePuzzle,
  difficultyForRating
};
