import React, { useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { ChevronLeft, CheckCircle2, XCircle, ArrowRight, Loader2, Info } from 'lucide-react';
import SuperBoard from '../components/SuperBoard';
import './PuzzlePage.css';

const API_BASE = process.env.REACT_APP_API_URL || '';

// --- ROBUST LOGIC HELPERS ---
const WIN_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

function checkWinner(cells) {
  for (const [a, b, c] of WIN_LINES) {
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) return cells[a];
  }
  return cells.filter(c => c !== null).length === 9 ? 'D' : null;
}

function deriveState(sequence = []) {
  const allBoards = Array.from({ length: 9 }, () => Array(9).fill(null));
  const boardWinners = Array(9).fill(null);
  
  sequence.forEach((moveIndex, turn) => {
    if (moveIndex === null || moveIndex === undefined) return;
    const m = Math.floor(moveIndex / 9);
    const c = moveIndex % 9;
    allBoards[m][c] = turn % 2 === 0 ? 'X' : 'O';
  });

  for (let i = 0; i < 9; i++) {
    boardWinners[i] = checkWinner(allBoards[i]);
  }

  let activeBoard = null;
  if (sequence.length > 0) {
    const lastMove = sequence[sequence.length - 1];
    if (lastMove !== null && lastMove !== undefined) {
      const target = lastMove % 9;
      activeBoard = boardWinners[target] ? null : target;
    }
  }

  return { allBoards, boardWinners, activeBoard };
}

const BOARD_NAMES = ['top-left', 'top-middle', 'top-right', 'middle-left', 'centre', 'middle-right', 'bottom-left', 'bottom-middle', 'bottom-right'];
const moveLocation = move => `${BOARD_NAMES[Math.floor(move / 9)]} board · ${BOARD_NAMES[move % 9]} square`;

function moveInsights(move, side) {
  if (!move) return ['Detailed move analysis is unavailable for this position.'];
  const opponent = side === 'X' ? 'O' : 'X';
  const insights = [];
  if (move.winsGame) insights.push('Completes a line of boards and wins the game immediately.');
  else if (move.capturesSector) insights.push('Wins this small board.');
  if (move.blocksMacroThreat) insights.push('Blocks an immediate threat to win the whole game.');
  else if (move.createsMacroFork) insights.push('Creates multiple threats to complete a line of boards.');
  if (!move.winsGame) {
    insights.push(move.givesFreeChoice
      ? `${opponent} can choose any open board next because the destination is closed.`
      : `${opponent} must play in the ${BOARD_NAMES[move.destination]} board next.`);
    if (move.allowsMacroWin) insights.push(`${opponent} can win the whole game on the next move.`);
    else if (move.allowsSectorCapture) insights.push(`${opponent} can win a small board on the next move.`);
    else insights.push(`${opponent} cannot win a small board on the next move.`);
  }
  return insights;
}

function comparisonInsight(played, best) {
  if (!played || !best) return null;
  if (best.winsGame && !played.winsGame) return 'The engine move wins the game immediately; your move does not.';
  if (played.allowsMacroWin && !best.allowsMacroWin) return 'Your move allows an immediate game-winning reply; the engine move does not.';
  if (best.blocksMacroThreat && !played.blocksMacroThreat) return 'The engine move blocks an immediate game-winning threat.';
  if (best.capturesSector && !played.capturesSector) return 'The engine move wins a small board immediately; your move does not.';
  if (played.allowsSectorCapture && !best.allowsSectorCapture) return 'Your move allows an immediate board capture; the engine move avoids it.';
  if (played.givesFreeChoice && !best.givesFreeChoice) return 'Your move gives your opponent a free choice of board; the engine move keeps them directed.';
  return 'The engine prefers its move after searching future replies. The difference is not explained by an immediate win or capture.';
}

export default function PuzzlePage() {
  const { gameId } = useParams();
  const { token, user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [puzzles, setPuzzles] = useState([]);
  const [index, setIndex] = useState(0);
  const [userRating, setUserRating] = useState(user?.puzzleRating || 1200);
  const [competitiveRating, setCompetitiveRating] = useState(user?.elo || 1200);
  const [solvedCount, setSolvedCount] = useState(0);
  const [attemptCount, setAttemptCount] = useState(0);
  
  const [result, setResult] = useState(null); 
  const [hoveredCell, setHoveredCell] = useState(null);
  const [optimisticSeq, setOptimisticSeq] = useState([]);
  const [comparison, setComparison] = useState('best');
  const [mode, setMode] = useState(gameId ? 'review' : 'rated');

  const loadPuzzle = useCallback(async () => {
    setStatus('loading');
    setError('');
    setResult(null);
    setHoveredCell(null);
    setComparison('best');
    try {
      const url = gameId ? `${API_BASE}/api/games/${gameId}/puzzles` : mode === 'daily' ? `${API_BASE}/api/games/puzzle/daily` : `${API_BASE}/api/games/puzzle/infinite-generate`;
      const res = await fetch(url, { headers: { 'x-auth-token': token } });
      const data = await res.json();
      if (!res.ok || (!data.puzzle && !data.puzzles)) {
        throw new Error(data.msg || data.error || 'Puzzle generation failed.');
      }
      
      const pzList = gameId ? data.puzzles : [data.puzzle];
      if (!pzList?.length) throw new Error('No puzzles are available for this game yet.');
      setPuzzles(pzList);
      setIndex(0);
      setOptimisticSeq(pzList[0].position || []);
      setUserRating(data.userCurrentRating || user?.puzzleRating || 1200);
      setCompetitiveRating(data.competitiveRating || user?.elo || 1200);
      
      setStatus('ready');
    } catch (e) {
      setError(e.message || 'Unable to load a puzzle.');
      setStatus('error');
    }
  }, [gameId, token, user, mode]);

  useEffect(() => { if(token) loadPuzzle(); }, [loadPuzzle, token]);

  const handleMove = async (m, c) => {
    if (result || status !== 'ready') return;
    const moveIdx = m * 9 + c;
    const current = puzzles[index];
    setStatus('submitting');
    setError('');
    setOptimisticSeq([...current.position, moveIdx]);

    try {
      const endpoint = gameId
        ? `${API_BASE}/api/games/puzzle/check`
        : `${API_BASE}/api/games/puzzle/infinite-submit`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-auth-token': token },
        body: JSON.stringify({ answer: moveIdx, position: current.position, mode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Unable to check this move.');
      setResult({ ...data, bestMove: data.bestMove, selected: moveIdx });
      setComparison(data.correct ? 'played' : 'best');
      setAttemptCount(count => count + 1);
      if (data.correct) setSolvedCount(count => count + 1);
      if (typeof data.newRating === 'number') setUserRating(data.newRating);
      setStatus('ready');
    } catch (e) { 
      setOptimisticSeq(current.position); 
      setError(e.message || 'Unable to submit the move.');
      setStatus('ready');
    }
  };

  const puzzle = puzzles[index];
  const displayMove = result ? (comparison === 'played' ? result.selected : result.bestMove) : null;
  const displaySequence = result && Number.isInteger(displayMove) && displayMove >= 0 ? [...puzzle.position, displayMove] : optimisticSeq;
  const { allBoards, boardWinners, activeBoard } = useMemo(() => deriveState(displaySequence), [displaySequence]);
  const mover = puzzle?.position.length % 2 === 0 ? 'X' : 'O';
  const preview = !result && hoveredCell !== null && puzzle ? deriveState([...puzzle.position, hoveredCell]) : null;
  const previewWinsGame = preview && WIN_LINES.some(line => line.every(i => preview.boardWinners[i] === mover));
  const previewDestination = preview?.activeBoard;
  const chosenAnalysis = result && (comparison === 'played' ? result.played : result.best);
  const isX = puzzle?.position.length % 2 === 0;
  const showRatingChange = !gameId && mode === 'rated' && typeof result?.delta === 'number';

  const handleNextPuzzle = () => {
    if (!gameId) {
      loadPuzzle();
      return;
    }

    if (index >= puzzles.length - 1) {
      navigate(`/review/${gameId}`);
      return;
    }

    const nextIndex = index + 1;
    setIndex(nextIndex);
    setResult(null);
    setError('');
    setHoveredCell(null);
    setOptimisticSeq(puzzles[nextIndex].position || []);
    setStatus('ready');
  };

  if (status === 'loading') {
    return (
      <div className="pz-clean-layout center-all">
        <Loader2 className="pz-spinner" size={40} />
        <p>Loading puzzle...</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="pz-clean-layout center-all">
        <XCircle size={40} />
        <p>{error}</p>
        <button className="pz-btn-primary pz-retry-btn" onClick={loadPuzzle}>Try again</button>
      </div>
    );
  }

  return (
    <div className="pz-clean-layout">
      {/* 1. Header Area */}
      <header className="pz-header">
        <button className="pz-back-btn" onClick={() => navigate(-1)}>
          <ChevronLeft size={18} /> Back
        </button>
        <div className="pz-header-title">Puzzles</div>
        <div className="pz-rating-badge">
          Puzzle rating <span className="font-bold">{userRating}</span>
        </div>
      </header>
      {!gameId && <nav className="pz-mode-switch" aria-label="Puzzle mode"><button className={mode==='rated'?'active':''} onClick={()=>setMode('rated')}>Rated sprint</button><button className={mode==='practice'?'active':''} onClick={()=>setMode('practice')}>Practice</button><button className={mode==='daily'?'active':''} onClick={()=>setMode('daily')}>Daily focus</button></nav>}

      {/* 2. Main Content Layout */}
      <main className="pz-main-content">
        
        {/* LEFT COLUMN: The Board */}
        <div className="pz-board-column">
          <div className="pz-board-wrapper">
            
            {puzzle && (
              <SuperBoard
                allBoards={allBoards}
                boardWinners={boardWinners}
                activeBoard={activeBoard}
                isMyTurn={!result && status === 'ready'}
                onPlay={handleMove}
                onHoverCell={(m, c) => setHoveredCell(m === null || result || allBoards[m][c] || boardWinners[m] || (activeBoard !== null && activeBoard !== m) ? null : m * 9 + c)}
                highlightedMove={displayMove}
                destinationBoard={result ? (chosenAnalysis?.winsGame ? null : chosenAnalysis?.destination) : (previewWinsGame ? null : previewDestination)}
                statusText={result ? (comparison === 'played' ? 'Your move' : 'Engine move') : undefined}
              />
            )}
          </div>
          <div className="pz-board-caption" aria-live="polite">{result ? (chosenAnalysis?.winsGame ? 'Highlighted square shows the winning move.' : 'Highlighted square shows the move · outlined board is the next destination') : hoveredCell !== null ? (previewWinsGame ? 'This move wins the game.' : previewDestination === null ? 'This move gives your opponent a free choice of open boards.' : `This move sends your opponent to the ${BOARD_NAMES[previewDestination]} board.`) : 'Select an open square in a highlighted board.'}</div>
        </div>

        {/* RIGHT COLUMN: Feedback & Controls */}
        <div className="pz-sidebar-column">
          {!result ? (
            <div className="pz-panel pz-panel-pending">
              <h2>Your turn</h2>
              <p className="pz-text-muted mb-4">Find the strongest move. Consider both the small board and where your opponent will play next.</p>
              <div className="pz-difficulty">
                <span>{puzzle?.difficulty || 'Training'}</span>
                <span>{puzzle?.theme || 'Tactical position'}</span>
              </div>
              <p className="pz-mode-copy">{mode==='rated'?'Rating changes after every attempt.':mode==='practice'?'Take your time and consider where each move sends your opponent.':'One focused position to sharpen your board routing.'}</p>
              {!gameId && (
                <p className="pz-level-note">
                  Difficulty matched to your competitive Elo of {competitiveRating}.
                </p>
              )}
              
              <div className="pz-turn-indicator">
                <span className={`turn-token ${isX ? 'turn-x' : 'turn-o'}`}>{isX ? 'X' : 'O'}</span>
                <span>to move</span>
              </div>

              <div className="pz-hint-box">
                <Info size={16} />
                <span>Choose a square to make your move. On desktop, hover over a square to preview the destination.</span>
              </div>
              {error && <p className="pz-inline-error" role="alert">{error}</p>}
              <div className="pz-session-stats">
                <span>Session solved</span>
                <strong>{solvedCount}/{attemptCount}</strong>
              </div>
              {status === 'submitting' && <p className="pz-submitting">Checking move…</p>}
            </div>
          ) : (
            <div className={`pz-panel pz-panel-result ${result.correct ? 'success' : 'error'}`}>
              <div className="result-header">
                {result.correct ? <CheckCircle2 size={28} /> : <XCircle size={28} />}
                <h2>{result.correct ? 'Correct!' : 'Inaccurate'}</h2>
              </div>
              
              <p className="pz-text-muted pz-result-intro">
                {result.correct ? 'A top move in the engine’s completed search.' : 'Compare your move with the engine’s choice and see what each one allows.'}
              </p>
              {!result.correct && result.played && result.best && <p className="pz-comparison-summary">{comparisonInsight(result.played, result.best)}</p>}
              {!result.correct && Number.isInteger(result.bestMove) && result.bestMove >= 0 && (
                <div className="pz-compare" role="group" aria-label="Compare moves">
                  <button type="button" className={comparison === 'played' ? 'active' : ''} aria-pressed={comparison === 'played'} onClick={() => setComparison('played')}>Your move</button>
                  <button type="button" className={comparison === 'best' ? 'active' : ''} aria-pressed={comparison === 'best'} onClick={() => setComparison('best')}>Engine move</button>
                </div>
              )}
              <div className="pz-insight" aria-live="polite">
                <span className="pz-eyebrow">{comparison === 'played' ? 'YOUR MOVE' : 'ENGINE MOVE'}</span>
                <h3>{Number.isInteger(displayMove) && displayMove >= 0 ? moveLocation(displayMove) : 'Move analysis'}</h3>
                <ul>{moveInsights(chosenAnalysis, mover).map(insight => <li key={insight}>{insight}</li>)}</ul>
                {result.searchDepth > 0 && <p className="pz-search-note">Engine preference based on a search of {result.searchDepth} {result.searchDepth === 1 ? 'move' : 'moves'} deep. A quiet position may depend on later play.</p>}
              </div>

              {showRatingChange && mode === 'rated' ? (
                <div className="pz-stat-row">
                  <span>Puzzle rating change</span>
                  <span className={`stat-delta ${result.delta > 0 ? 'positive' : 'negative'}`}>
                    {result.delta > 0 ? `+${result.delta}` : result.delta}
                  </span>
                </div>
              ) : (
                <div className="pz-stat-row">
                  <span>Training result</span>
                  <span>{result.correct ? 'Solved' : 'Reviewed'}</span>
                </div>
              )}

              <button className="pz-btn-primary" onClick={handleNextPuzzle}>
                {gameId && index === puzzles.length - 1 ? 'Back to Review' : 'Next Puzzle'}
                <ArrowRight size={18} />
              </button>
            </div>
          )}
        </div>

      </main>
    </div>
  );
}
