// client/src/App.js
import React, { useContext } from 'react';
import { BrowserRouter as Router, Route, Routes, Outlet } from 'react-router-dom';
import './App.css';

// --- Context Providers ---
import { AuthProvider, AuthContext } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { GameProvider } from './context/GameContext';
import { ThemeProvider } from './context/ThemeContext';

// --- Components & Layouts ---
import Navbar from './components/Navbar';
import {ThemeSwitcher} from './components/ThemePicker';
import PrivateRoute from './routing/PrivateRoute';
import GameLayout from './layouts/GameLayout';

// --- Pages ---
import HomePage from './pages/HomePage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import OAuthCallbackPage from './pages/OAuthCallbackPage';
import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';
import PlayPage from './pages/PlayPage';
import ComputerPage from './pages/ComputerPage';
import GamePage from './pages/GamePage';
import SettingsPage from './pages/SettingsPage';
import TournamentPage from './pages/TournamentPage';

// --- SOX Engine Pages (NEW) ---
import ReviewPage from './pages/ReviewPage';
import LegalPage, { LegalLinks } from './pages/LegalPage';
import PuzzlePage from './pages/PuzzlePage';
import GamesHistoryPage from './pages/GamesHistoryPage';
import OfflineGamePage from './pages/OfflineGamePage';
import OfflineReviewPage from './pages/OfflineReviewPage';
import MembershipPage from './pages/MembershipPage';
import NotFoundPage from './pages/NotFoundPage';

const MainLayout = () => (
  <>
    <Navbar />
    <Outlet />
  </>
);

const SessionReady = ({ children }) => {
  const { loading } = useContext(AuthContext);
  return loading ? <div role="status">Checking your session…</div> : children;
};

export const AppContent = () => {
  return (
    <Routes>
      {/* Public Routes */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/cookie-policy" element={<LegalPage type="cookies" />} />
        <Route path="/terms" element={<LegalPage type="terms" />} />
        <Route path="/register" element={<SessionReady><RegisterPage /></SessionReady>} />
        <Route path="/login" element={<SessionReady><LoginPage /></SessionReady>} />
        <Route path="/auth/callback" element={<SessionReady><OAuthCallbackPage /></SessionReady>} />
        <Route path="/play/local" element={<OfflineGamePage />} />
        <Route path="/review/offline/:gameId" element={<OfflineReviewPage />} />
        <Route path="/membership" element={<MembershipPage />} />
      </Route>

      <Route element={<MainLayout />}><Route path="*" element={<NotFoundPage />} /></Route>

      {/* Private Routes (Main Layout) */}
      <Route
        element={
          <PrivateRoute>
            <GameProvider>
              <MainLayout />
            </GameProvider>
          </PrivateRoute>
        }
      >
        <Route path="/dashboard"                          element={<DashboardPage />} />
        <Route path="/profile/:username"                  element={<ProfilePage />} />
        <Route path="/games/history"                      element={<GamesHistoryPage />} />
        <Route path="/play/computer" element={<ComputerPage />} />
        <Route path="/play/computer/:gameId" element={<ComputerPage />} />
        <Route path="/play"                               element={<PlayPage />} />
        <Route path="/settings"                           element={<SettingsPage />} />
        <Route path="/tournament"                         element={<PrivateRoute><TournamentPage /></PrivateRoute>} />
        <Route path="/tournament/:tournamentId"           element={<PrivateRoute><TournamentPage /></PrivateRoute>} />

        {/* SOX Engine routes (NEW) */}
        <Route path="/review/:gameId"                     element={<ReviewPage />} />
        <Route path="/puzzles"                            element={<PuzzlePage />} />
        <Route path="/puzzles/:gameId"                    element={<PuzzlePage />} />
      </Route>

      {/* Game Route (Special Layout) */}
      <Route
        element={
          <PrivateRoute>
            <GameProvider>
              <GameLayout />
            </GameProvider>
          </PrivateRoute>
        }
      >
        <Route path="/game/:gameId" element={<GamePage />} />
      </Route>
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <ThemeProvider>
          <Router>
            <div className="app-background"></div>
            <div className="App">
              <AppContent />
              <LegalLinks />
              <ThemeSwitcher />
            </div>
          </Router>
        </ThemeProvider>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
