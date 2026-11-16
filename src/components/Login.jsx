import React, { useState } from 'react';
import { Shield, Lock, User, ArrowRight, AlertCircle, Loader2, Server, Check } from 'lucide-react';
import api, { setToken, getBackendUrl, setBackendUrl } from '../api';

export default function Login({ onLoginSuccess, onCancel }) {
  const [username, setUsername] = useState('Sachith');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [customServerUrl, setCustomServerUrl] = useState(() => getBackendUrl());
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveServer = (e) => {
    e.preventDefault();
    setBackendUrl(customServerUrl);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Please provide both username and password.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const data = await api.login(username, password);
      setToken(data.token);
      if (onLoginSuccess) {
        onLoginSuccess(data.token, data.user);
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="login-icon-box">
            <Shield size={28} />
          </div>
          <h2>TorrentFlow Admin</h2>
          <p className="stat-sub">Enter your credentials to access the downloader dashboard</p>
        </div>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label className="form-label">Username</label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: '2.5rem', width: '100%' }}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                required
                autoComplete="username"
              />
              <User
                size={18}
                style={{
                  position: 'absolute',
                  left: '0.85rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-dim)'
                }}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                type="password"
                className="form-input"
                style={{ paddingLeft: '2.5rem', width: '100%' }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                autoComplete="current-password"
              />
              <Lock
                size={18}
                style={{
                  position: 'absolute',
                  left: '0.85rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-dim)'
                }}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ marginTop: '0.5rem', width: '100%' }} disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={18} className="spin" />
                <span>Authenticating...</span>
              </>
            ) : (
              <>
                <span>Sign In to Dashboard</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>

          <div style={{ marginTop: '1.25rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '0.85rem' }}>
            <button
              type="button"
              onClick={() => setShowServerConfig((prev) => !prev)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-dim)',
                fontSize: '0.82rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                margin: '0 auto'
              }}
            >
              <Server size={14} />
              <span>{showServerConfig ? 'Hide Server Connection' : 'Oracle Cloud VPS / Backend Settings'}</span>
            </button>

            {showServerConfig && (
              <div style={{ marginTop: '0.75rem', background: 'rgba(0, 0, 0, 0.25)', padding: '0.75rem', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.35rem' }}>
                  Backend Server URL (e.g. Oracle Cloud VPS IP)
                </label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="http://YOUR_ORACLE_IP:3000"
                    value={customServerUrl}
                    onChange={(e) => setCustomServerUrl(e.target.value)}
                    style={{ fontSize: '0.8rem', padding: '0.4rem 0.6rem', flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleSaveServer}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {savedNotice ? <Check size={14} color="var(--color-success)" /> : 'Save'}
                  </button>
                </div>
                {savedNotice && (
                  <span style={{ fontSize: '0.72rem', color: 'var(--color-success)', marginTop: '4px', display: 'block' }}>
                    Server URL saved to browser!
                  </span>
                )}
              </div>
            )}
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#60a5fa',
                cursor: 'pointer',
                marginTop: '1rem',
                width: '100%',
                textAlign: 'center',
                fontSize: '0.9rem',
                fontWeight: 500
              }}
            >
              ← Back to Movie Watch Portal
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

