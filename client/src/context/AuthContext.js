// client/src/context/AuthContext.js
import React, { createContext, useState, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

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
          const refresh = await axios.post(`${API}/api/auth/refresh`, {}, { withCredentials: true });
          activeToken = refresh.data.token;
          if (active) applyToken(activeToken);
        }
        const res = await axios.get(`${API}/api/auth`, { headers: { 'x-auth-token': activeToken }, withCredentials: true });
        if (active) { setUser(res.data); setIsAuthenticated(true); }
      } catch {
        if (active) { applyToken(null); setUser(null); setIsAuthenticated(false); }
      } finally { if (active) setLoading(false); }
    };
    loadUser();
    return () => { active = false; };
  }, [token, API]);

  useEffect(() => {
    if (!token) return undefined;
    const timer = setInterval(async () => {
      try { const response = await axios.post(`${API}/api/auth/refresh`, {}, { withCredentials: true }); applyToken(response.data.token); }
      catch { applyToken(null); setUser(null); setIsAuthenticated(false); }
    }, 12 * 60 * 1000);
    return () => clearInterval(timer);
  }, [token, API]);

  const login = async (formData) => {
    try {
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/users/login`, formData);
      applyToken(res.data.token);
      return { success: true };
    } catch (err) {
      return { success: false, message: err.response?.data?.msg || 'Unable to connect. Please try again.' };
    }
  };

  const completeOAuthLogin = (oauthToken) => {
    if (!oauthToken) return false;
    applyToken(oauthToken);
    return true;
  };

  const logout = async () => {
    try { await axios.post(`${API}/api/auth/logout`, {}, { headers: token ? { 'x-auth-token': token } : {}, withCredentials: true }); } catch {}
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

export { AuthProvider, AuthContext };
