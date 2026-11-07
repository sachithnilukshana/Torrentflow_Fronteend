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
  const [pathname, setPathname] = useState(() => window.location.pathname.toLowerCase());

  // Listen to browser navigation (back / forward buttons)
  useEffect(() => {
    const onLocationChange = () => {
      setPathname(window.location.pathname.toLowerCase());
    };
    window.addEventListener('popstate', onLocationChange);
    return () => window.removeEventListener('popstate', onLocationChange);
  }, []);

  const navigateTo = (path) => {
    window.history.pushState({}, '', path);
    setPathname(path.toLowerCase());
  };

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
    navigateTo('/adminpanel');
  };

  const handleLogout = () => {
    setToken(null);
    setCurrentToken(null);
    setUser(null);
    navigateTo('/adminpanel');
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

  // 1. Admin Panel Route (/adminpanel or /admin)
  const isAdminRoute = pathname.startsWith('/adminpanel') || pathname.startsWith('/admin');
  if (isAdminRoute) {
    if (token && user) {
      return (
        <Dashboard
          user={user}
          onLogout={handleLogout}
          onSwitchToWatch={() => navigateTo('/cinema')}
        />
      );
    }
    return (
      <Login
        onLoginSuccess={handleLoginSuccess}
        onCancel={() => navigateTo('/cinema')}
      />
    );
  }

  // 2. Cinema Web Portal Route (/cinema, /torrentflowcinema, /watch, or root /)
  return (
    <WatchPortal
      onGoToAdmin={() => navigateTo('/adminpanel')}
    />
  );
}
