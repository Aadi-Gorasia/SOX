import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import { AuthContext } from './context/AuthContext';
import { AppContent } from './App';

vi.mock('./components/Navbar', () => ({ default: () => null }));
vi.mock('./pages/OfflineGamePage', () => ({ default: () => <div>Local game ready</div> }));

describe('public and private routes while session restore is pending', () => {
  test('local play is available without waiting for the backend', () => {
    render(<AuthContext.Provider value={{ loading: true, isAuthenticated: false }}><MemoryRouter initialEntries={['/play/local']}><AppContent /></MemoryRouter></AuthContext.Provider>);
    expect(screen.getByText('Local game ready')).toBeInTheDocument();
  });
  test('protected routes still wait for authentication', () => {
    render(<AuthContext.Provider value={{ loading: true, isAuthenticated: false }}><MemoryRouter initialEntries={['/dashboard']}><AppContent /></MemoryRouter></AuthContext.Provider>);
    expect(screen.getByText('Loading Authentication...')).toBeInTheDocument();
  });
  test('sign-in waits for session restoration to avoid overlapping requests', () => {
    render(<AuthContext.Provider value={{ loading: true, isAuthenticated: false }}><MemoryRouter initialEntries={['/login']}><AppContent /></MemoryRouter></AuthContext.Provider>);
    expect(screen.getByRole('status')).toHaveTextContent('Checking your session');
  });
});
