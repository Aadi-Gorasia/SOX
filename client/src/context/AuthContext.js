// client/src/context/AuthContext.js
import React, { createContext, useState, useEffect, useRef } from 'react';
import axios from 'axios';

const AuthContext = createContext();
let initialRefresh = null;
function withSessionLock(run) {
  return navigator.locks?.request ? navigator.locks.request('sox-session-refresh', run) : run();
}
function refreshSession(api, current = () => true) {
  // Cookie rotation is serialized across same-origin tabs where Web Locks exists.
  return withSessionLock(() => current() ? axios.post(`${api}/api/auth/refresh`, {}, { withCredentials: true }) : null);
}
function restoreSession(api) {
  if (!initialRefresh) initialRefresh = refreshSession(api).finally(() => { initialRefresh = null; });
  return initialRefresh;
}

const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const restoreAllowed = useRef(true);
  const sessionGeneration = useRef(0);

  const API = process.env.REACT_APP_API_URL || '';
  const applyToken = value => {
    setToken(value || null);
    if (value) axios.defaults.headers.common['x-auth-token'] = value;
    else delete axios.defaults.headers.common['x-auth-token'];
  };
  useEffect(() => { axios.defaults.withCredentials = true; }, []);
  useEffect(() => {
    let active = true;
    const loadUser = async () => {
      try {
        let activeToken = token;
        if (!activeToken) {
          // OAuth returns an access token in the fragment. Rotating its session
          // before the callback reads it would invalidate that token.
          if (!restoreAllowed.current || (window.location.pathname === '/auth/callback' && new URLSearchParams(window.location.hash.slice(1)).has('token'))) {
            if (active) setLoading(false);
            return;
          }
          const refresh = await restoreSession(API);
          activeToken = refresh.data.token;
          if (active) { restoreAllowed.current = false; applyToken(activeToken); }
        }
        const res = await axios.get(`${API}/api/auth`, { headers: { 'x-auth-token': activeToken }, withCredentials: true });
        if (active) { setUser(res.data); setIsAuthenticated(true); }
      } catch {
        if (active) { restoreAllowed.current = false; applyToken(null); setUser(null); setIsAuthenticated(false); }
      } finally { if (active) setLoading(false); }
    };
    loadUser();
    return () => { active = false; };
  }, [token, API]);

  useEffect(() => {
    if (!token) return undefined;
    const timer = setInterval(async () => {
      const generation = sessionGeneration.current;
      try { const response = await refreshSession(API, () => generation === sessionGeneration.current); if (response && generation === sessionGeneration.current) applyToken(response.data.token); }
      catch { if (generation === sessionGeneration.current) { applyToken(null); setUser(null); setIsAuthenticated(false); } }
    }, 12 * 60 * 1000);
    return () => clearInterval(timer);
  }, [token, API]);

  const login = async (formData) => {
    try {
      const res = await axios.post(`${API}/api/users/login`, formData, { withCredentials: true });
      sessionGeneration.current++;
      restoreAllowed.current = false;
      applyToken(res.data.token);
      return { success: true };
    } catch (err) {
      return { success: false, message: err.response?.data?.msg || 'Unable to connect. Please try again.' };
    }
  };

  const completeOAuthLogin = (oauthToken) => {
    if (!oauthToken) return false;
    sessionGeneration.current++;
    restoreAllowed.current = false;
    applyToken(oauthToken);
    return true;
  };

  const logout = async () => {
    restoreAllowed.current = false;
    sessionGeneration.current++;
    try { await withSessionLock(() => axios.post(`${API}/api/auth/logout`, {}, { headers: token ? { 'x-auth-token': token } : {}, withCredentials: true })); } catch {}
    applyToken(null);
    setUser(null);
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider value={{ token, isAuthenticated, loading, user, login, completeOAuthLogin, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export { AuthProvider, AuthContext, refreshSession };
