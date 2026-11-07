import React, { useState, useEffect } from 'react';
import { getToken, setToken, api } from './api';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import MoviePlayer from './components/MoviePlayer';
import WatchPortal from './components/WatchPortal';
import { Loader2 } from 'lucide-react';
import './styles.css';

export default function App() {
  const [token, setCurrentToken] = useState(getToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const [viewMode, setViewMode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const hasKey = params.has('key') || params.has('hash');
    const p = window.location.pathname.toLowerCase();
    const isCinema = p.startsWith('/torrentflowcinema') || p.startsWith('/torrenflowcinema') || p.startsWith('/watch') || p.startsWith('/cinema');
    return hasKey || isCinema || !getToken() ? 'watch' : 'admin';
  });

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
    setShowLogin(false);
    setViewMode('admin');
  };

  const handleLogout = () => {
    setToken(null);
    setCurrentToken(null);
    setUser(null);
    setShowLogin(false);
    setViewMode('watch');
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

  // Direct internal player route for legacy admin catalogue
  const movieMatch = window.location.pathname.match(/^\/movies\/([^/]+)$/);
  if (movieMatch) return <MoviePlayer movieId={decodeURIComponent(movieMatch[1])} />;

  // If user clicked Admin Login and is not yet authenticated
  if (showLogin && (!token || !user)) {
    return <Login onLoginSuccess={handleLoginSuccess} onCancel={() => setShowLogin(false)} />;
  }

  // If user is authenticated as Admin and is in admin mode
  if (token && user && viewMode === 'admin') {
    return (
      <Dashboard
        user={user}
        onLogout={handleLogout}
        onSwitchToWatch={() => {
          const url = new URL(window.location.href);
          url.pathname = '/torrentflowcinema';
          window.history.pushState({}, '', url.toString());
          setViewMode('watch');
        }}
      />
    );
  }

  // Public Movie Watch Portal (Default view for public and key holders)
  return (
    <WatchPortal
      onGoToAdmin={() => {
        if (token && user) {
          setViewMode('admin');
        } else {
          setShowLogin(true);
        }
      }}
    />
  );
}
