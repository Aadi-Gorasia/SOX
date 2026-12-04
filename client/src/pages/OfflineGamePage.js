import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import SuperBoard from '../components/SuperBoard';
import { checkSmallBoardWin, getGlobalWinner } from '../utils/boardLogic';
import './OfflineGamePage.css';

const emptyState = () => ({ allBoards: Array.from({ length: 9 }, () => Array(9).fill(null)), boardWinners: Array(9).fill(null), activeBoard: null, moves: [], winner: null });

export default function OfflineGamePage() {
  const [game, setGame] = useState(emptyState);
  const turn = game.moves.length % 2 === 0 ? 'X' : 'O';
  const play = (boardIndex, cellIndex) => setGame(current => {
    if (current.winner || current.allBoards[boardIndex][cellIndex] || (current.activeBoard !== null && current.activeBoard !== boardIndex) || current.boardWinners[boardIndex]) return current;
    const allBoards = current.allBoards.map(board => [...board]);
    const boardWinners = [...current.boardWinners];
    allBoards[boardIndex][cellIndex] = current.moves.length % 2 === 0 ? 'X' : 'O';
    const smallWinner = checkSmallBoardWin(allBoards[boardIndex]);
    boardWinners[boardIndex] = smallWinner || (allBoards[boardIndex].every(Boolean) ? 'D' : null);
    const nextBoard = boardWinners[cellIndex] || allBoards[cellIndex].every(Boolean) ? null : cellIndex;
    const winner = getGlobalWinner(boardWinners);
    return { allBoards, boardWinners, activeBoard: nextBoard, moves: [...current.moves, { boardIndex, cellIndex }], winner };
  });
  const title = game.winner ? (game.winner === 'D' ? 'It’s a draw' : `${game.winner} wins the match`) : `${turn} to move`;
  const progress = useMemo(() => `${game.moves.length} moves · Local-only`, [game.moves.length]);
  return <main className="offline-page">
    <header><Link to="/">SOX</Link><span>OFFLINE TABLETOP</span><Link to="/play">Online play</Link></header>
    <section className="offline-intro"><div><p className="offline-eyebrow">Two players · one screen</p><h1>{title}</h1><p>Pass the device after each move. Nothing is sent to a server and no account is required.</p></div><button onClick={() => setGame(emptyState())}>New local match</button></section>
    <section className="offline-board-area"><div className="offline-player x"><b>X</b><span>Player one</span></div><div className="offline-board"><SuperBoard allBoards={game.allBoards} boardWinners={game.boardWinners} activeBoard={game.activeBoard} gameWinner={game.winner} isMyTurn={!game.winner} onPlay={play}/></div><div className="offline-player o"><b>O</b><span>Player two</span></div></section>
    <p className="offline-progress">{progress}{game.winner && ' · Start a new match to play again'}</p>
  </main>;
}
