import React, { useState, useEffect } from 'react';
import { getToken, setToken, api } from './api';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import MoviePlayer from './components/MoviePlayer';
import { Loader2 } from 'lucide-react';
import './styles.css';

export default function App() {
  const [token, setCurrentToken] = useState(getToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function verifyAuth() {
      const storedToken = getToken();
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const res = await api.getMe();
        setUser(res.user);
        setCurrentToken(storedToken);
      } catch (err) {
        setToken(null);
        setCurrentToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    verifyAuth();
  }, []);

  const handleLoginSuccess = (newToken, authUser) => {
    setCurrentToken(newToken);
    setUser(authUser);
  };

  const handleLogout = () => {
    setToken(null);
    setCurrentToken(null);
    setUser(null);
  };

  if (loading) {
    return (
      <div className="login-container">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <Loader2 size={36} color="var(--color-primary)" className="spin" />
          <p style={{ color: 'var(--text-muted)' }}>Connecting to TorrentFlow...</p>
        </div>
      </div>
    );
  }

  if (!token || !user) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  const movieMatch = window.location.pathname.match(/^\/movies\/([^/]+)$/);
  if (movieMatch) return <MoviePlayer movieId={decodeURIComponent(movieMatch[1])} />;

  return <Dashboard user={user} onLogout={handleLogout} />;
}

