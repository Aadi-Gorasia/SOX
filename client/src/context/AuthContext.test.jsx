import React, { StrictMode, useContext } from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import axios from 'axios';
import { AuthContext, AuthProvider, refreshSession } from './AuthContext';

vi.mock('axios', () => ({ default: { defaults: { headers: { common: {} } }, post: vi.fn(), get: vi.fn() } }));
function Status() { const { token, loading, logout } = useContext(AuthContext); return <><span>{loading ? 'loading' : token || 'signed out'}</span><button onClick={logout}>Log out</button></>; }
beforeEach(() => { vi.clearAllMocks(); window.history.replaceState({}, '', '/'); axios.get.mockResolvedValue({ data: { username: 'Player' } }); });

test('Strict Mode restores a session once and logging out does not restore it again', async () => {
  axios.post.mockImplementation(url => url.endsWith('/refresh') ? Promise.resolve({ data: { token: 'restored' } }) : Promise.resolve({ data: {} }));
  render(<StrictMode><AuthProvider><Status /></AuthProvider></StrictMode>);
  await screen.findByText('restored');
  expect(axios.post.mock.calls.filter(([url]) => url.endsWith('/refresh'))).toHaveLength(1);
  fireEvent.click(screen.getByText('Log out'));
  await screen.findByText('signed out');
  await waitFor(() => expect(axios.post.mock.calls.filter(([url]) => url.endsWith('/refresh'))).toHaveLength(1));
});

test('OAuth callback does not rotate the session before consuming its token', async () => {
  window.history.replaceState({}, '', '/auth/callback#token=callback-token');
  render(<AuthProvider><Status /></AuthProvider>);
  await screen.findByText('signed out');
  expect(axios.post).not.toHaveBeenCalled();
});

test('refresh requests use the same cross-tab lock before reading the cookie', async () => {
  const request = vi.fn((name, callback) => callback());
  Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
  axios.post.mockResolvedValue({ data: { token: 'fresh' } });
  try {
    await refreshSession('https://example.test');
    expect(request).toHaveBeenCalledWith('sox-session-refresh', expect.any(Function));
    expect(axios.post).toHaveBeenCalledWith('https://example.test/api/auth/refresh', {}, { withCredentials: true });
  } finally { delete navigator.locks; }
});
