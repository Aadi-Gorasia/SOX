import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OfflineGamePage from './OfflineGamePage';

vi.mock('../components/SuperBoard', () => ({ default: ({ onPlay, isMyTurn }) => <button disabled={!isMyTurn} onClick={() => onPlay(0, 0)}>Play square</button> }));

describe('offline clock', () => {
 beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
 afterEach(() => vi.useRealTimers());
 it('charges elapsed time on a move and gives increment only to the mover', () => {
  render(<MemoryRouter><OfflineGamePage /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Time control'), { target: { value: '1' } });
  fireEvent.click(screen.getByText('Start match'));
  act(() => vi.advanceTimersByTime(10100));
  fireEvent.click(screen.getByText('Play square'));
  expect(screen.getAllByText('2:52').length).toBeGreaterThan(0);
  expect(screen.getByText('O to move')).toBeInTheDocument();
 });
 it('rejects a move if its clock expired before the next timer tick', () => {
  render(<MemoryRouter><OfflineGamePage /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Time control'), { target: { value: '0' } });
  fireEvent.click(screen.getByText('Start match'));
  act(() => { vi.setSystemTime(Date.now() + 60001); });
  fireEvent.click(screen.getByText('Play square'));
  expect(screen.getByText('O wins on time')).toBeInTheDocument();
  expect(screen.getByText(/0 moves/)).toBeInTheDocument();
 });
 it('lets players revisit a completed local game after starting a new match', () => {
  render(<MemoryRouter><OfflineGamePage /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Time control'), { target: { value: '0' } });
  fireEvent.click(screen.getByText('Start match'));
  act(() => vi.advanceTimersByTime(60000));
  expect(screen.getByText('Review this game')).toBeInTheDocument();
  fireEvent.click(screen.getByText('New local match'));
  expect(screen.getByRole('heading', { name: 'Recent local games' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /O won · 0 moves/ })).toHaveAttribute('href', expect.stringContaining('/review/offline/'));
 });
 it('reports storage failures instead of crashing or claiming a match was saved', () => {
  localStorage.setItem('sox-offline-games', '{invalid');
  render(<MemoryRouter><OfflineGamePage /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Time control'), { target: { value: '0' } });
  fireEvent.click(screen.getByText('Start match'));
  act(() => vi.advanceTimersByTime(60000));
  expect(screen.getByRole('alert')).toHaveTextContent('could not be saved');
  expect(screen.queryByText('Review this game')).not.toBeInTheDocument();
 });
});
