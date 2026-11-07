import React, { useState, useEffect } from 'react';
import {
  Download,
  Upload,
  CheckCircle,
  Clock,
  Layers,
  LogOut,
  FolderDown,
  Server,
  CloudUpload,
  Radio,
  HardDrive,
  Cpu,
  Bot,
  Play
} from 'lucide-react';
import api, { setToken } from '../api';
import { connectSocket, disconnectSocket } from '../socket';
import AddTorrent from './AddTorrent';
import TorrentList from './TorrentList';
import UploadToBackblazeB2 from './UploadToBackblazeB2';
import MovieCatalogue from './MovieCatalogue';
import HashSearch from './HashSearch';

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function formatSpeed(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec <= 0) return '0 KB/s';
  return `${formatBytes(bytesPerSec)}/s`;
}

export default function Dashboard({ user, onLogout, onSwitchToWatch }) {
  const [activeTab, setActiveTab] = useState('torrents'); // 'torrents' | 'backblazeB2' | 'system'
  const [torrents, setTorrents] = useState([]);
  const [stats, setStats] = useState({
    totalTorrents: 0,
    activeCount: 0,
    completedCount: 0,
    queuedCount: 0,
    downloadSpeed: 0,
    uploadSpeed: 0,
    downloadPath: '',
    maxActiveTorrents: 3
  });
  const [healthInfo, setHealthInfo] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [toasts, setToasts] = useState([]);

  const addToast = (message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const fetchTorrents = async () => {
    try {
      const data = await api.getTorrents();
      setTorrents(data.torrents || []);
      if (data.stats) {
        setStats(data.stats);
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const fetchHealth = async () => {
    try {
      const h = await api.getHealth();
      setHealthInfo(h);
    } catch (err) {
      // Ignore health poll errors
    }
  };

  useEffect(() => {
    fetchTorrents();
    fetchHealth();

    // Setup Socket.IO
    connectSocket(null, {
      onConnect: () => {
        setSocketConnected(true);
      },
      onDisconnect: () => {
        setSocketConnected(false);
      },
      onSnapshot: (data) => {
        if (data.torrents) setTorrents(data.torrents);
        if (data.stats) setStats(data.stats);
      },
      onProgress: (progressData) => {
        // Update live speeds and active list
        setStats((prev) => ({
          ...prev,
          downloadSpeed: progressData.totalDownloadSpeed || 0,
          uploadSpeed: progressData.totalUploadSpeed || 0,
          activeCount: progressData.activeCount ?? prev.activeCount,
          queuedCount: progressData.queuedCount ?? prev.queuedCount
        }));

        if (Array.isArray(progressData.torrents)) {
          setTorrents((prev) => {
            const map = new Map(prev.map((t) => [t.infoHash, t]));
            for (const active of progressData.torrents) {
              map.set(active.infoHash, { ...map.get(active.infoHash), ...active });
            }
            return Array.from(map.values());
          });
        }
      },
      onCompleted: (torrent) => {
        addToast(`Download complete: ${torrent.name}`, 'success');
        fetchTorrents();
      },
      onError: (errData) => {
        addToast(`Torrent error: ${errData.errorMessage || 'Engine failure'}`, 'error');
        fetchTorrents();
      },
      onUploadProgress: (uploadData) => {
        if (!uploadData.infoHash || !uploadData.filePath) return;
        setTorrents((prev) => prev.map((torrent) => {
          if (torrent.infoHash !== uploadData.infoHash) return torrent;
          return {
            ...torrent,
            backblazeB2Uploads: (torrent.backblazeB2Uploads || []).map((upload) => (
              upload.filePath === uploadData.filePath
                ? { ...upload, status: 'uploading', progress: uploadData.progress }
                : upload
            ))
          };
        }));
      },
      onUploadCompleted: (uploadData) => {
        addToast(`Backblaze B2 upload completed: ${uploadData.filename || uploadData.filePath}`, 'success');
        fetchTorrents();
      },
      onUploadError: (uploadErr) => {
        addToast(`Backblaze B2 error: ${uploadErr.error}`, 'error');
        fetchTorrents();
      }
    });

    return () => {
      disconnectSocket();
    };
  }, []);

  const handleLogoutClick = () => {
    setToken(null);
    disconnectSocket();
    if (onLogout) onLogout();
  };

  return (
    <div className="app-container">
      {/* Navigation Header */}
      <nav className="navbar">
        <div className="nav-brand">
          <div className="brand-icon">
            <FolderDown size={22} />
          </div>
          <span>TorrentFlow</span>
          <span className="brand-tag">WebTorrent</span>
        </div>

        <div className="nav-actions">
          <div className="socket-badge">
            <span className={`status-dot ${socketConnected ? 'online' : 'offline'}`} />
            <span>{socketConnected ? 'Realtime Connected' : 'Connecting...'}</span>
          </div>

          {onSwitchToWatch && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onSwitchToWatch}
              title="Switch to Public Cinema Watch Portal"
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Play size={14} />
              <span>TorrentFlow Cinema</span>
            </button>
          )}

          <div className="user-pill">
            <span>{user?.username || 'Admin'}</span>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleLogoutClick}
            title="Sign Out"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>

          <button type="button" className={`tab-btn ${activeTab === 'movies' ? 'active' : ''}`} onClick={() => setActiveTab('movies')}>
            <Play size={18} /><span>Movies</span>
          </button>
        </div>
      </nav>

      <main className="main-content">
        {/* Statistics Overview Cards */}
        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-info">
              <span className="stat-label">Active Downloads</span>
              <span className="stat-value">
                {stats.activeCount} <span style={{ fontSize: '0.9rem', color: 'var(--text-dim)' }}>/ {stats.maxActiveTorrents} slots</span>
              </span>
              <span className="stat-sub">{stats.queuedCount} queued in pipeline</span>
            </div>
            <div className="stat-icon-wrap blue">
              <Download size={24} />
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-info">
              <span className="stat-label">Download Speed</span>
              <span className="stat-value" style={{ color: 'var(--color-cyan)' }}>
                {formatSpeed(stats.downloadSpeed)}
              </span>
              <span className="stat-sub">Aggregated live throughput</span>
            </div>
            <div className="stat-icon-wrap cyan">
              <Radio size={24} />
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-info">
              <span className="stat-label">Upload Speed</span>
              <span className="stat-value" style={{ color: 'var(--text-muted)' }}>
                {formatSpeed(stats.uploadSpeed)}
              </span>
              <span className="stat-sub">Peer seeding bandwidth</span>
            </div>
            <div className="stat-icon-wrap purple">
              <Upload size={24} />
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-info">
              <span className="stat-label">Completed Torrents</span>
              <span className="stat-value" style={{ color: 'var(--color-success)' }}>
                {stats.completedCount}
              </span>
              <span className="stat-sub">Completed downloads and cloud uploads</span>
            </div>
            <div className="stat-icon-wrap green">
              <CheckCircle size={24} />
            </div>
          </div>
        </section>

        {/* Dashboard Tabs */}
        <div className="dashboard-tabs">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'torrents' ? 'active' : ''}`}
            onClick={() => setActiveTab('torrents')}
          >
            <Layers size={18} />
            <span>Torrents ({torrents.length})</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${activeTab === 'backblazeB2' ? 'active' : ''}`}
            onClick={() => setActiveTab('backblazeB2')}
          >
            <CloudUpload size={18} />
            <span>Backblaze B2 & Completed Files</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${activeTab === 'system' ? 'active' : ''}`}
            onClick={() => setActiveTab('system')}
          >
            <Server size={18} />
            <span>System & Engine</span>
          </button>
        </div>

        {/* Tab 1: Torrents */}
        {activeTab === 'torrents' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <HashSearch />
            <AddTorrent
              onTorrentAdded={(newTorrent) => {
                fetchTorrents();
              }}
              onNotify={addToast}
            />

            <TorrentList
              torrents={torrents}
              onNotify={addToast}
              onRefresh={fetchTorrents}
              onOpenBackblazeB2Upload={(torrent) => {
                setActiveTab('backblazeB2');
              }}
            />
          </div>
        )}

        {/* Tab 2: Backblaze B2 & Downloads */}
        {activeTab === 'backblazeB2' && (
          <UploadToBackblazeB2 onNotify={addToast} />
        )}

        {activeTab === 'movies' && <MovieCatalogue />}

        {/* Tab 3: System & Engine */}
        {activeTab === 'system' && (
          <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div className="panel-header">
              <div className="panel-title">
                <Server size={20} color="var(--color-primary)" />
                <span>Engine & Environment Status</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
              <div style={{ background: 'var(--bg-input)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <HardDrive size={18} color="var(--color-primary)" />
                  <strong style={{ fontSize: '0.9rem' }}>Download Storage</strong>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Path: <code style={{ color: 'var(--text-main)', background: 'var(--bg-main)', padding: '0.1rem 0.3rem', borderRadius: 4 }}>{stats.downloadPath || './downloads'}</code>
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Auto-upload to Backblaze B2: {healthInfo?.autoUpload ? 'Enabled' : 'Disabled'}
                </p>
              </div>

              <div style={{ background: 'var(--bg-input)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <Cpu size={18} color="var(--color-cyan)" />
                  <strong style={{ fontSize: '0.9rem' }}>WebTorrent Engine</strong>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Backend Uptime: <strong>{healthInfo?.uptime ? `${Math.floor(healthInfo.uptime / 60)} mins` : 'Active'}</strong>
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Hybrid BitTorrent / WebRTC client over TCP, uTP, and DHT
                </p>
              </div>

              <div style={{ background: 'var(--bg-input)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <Bot size={18} color="var(--color-purple)" />
                  <strong style={{ fontSize: '0.9rem' }}>Telegram Integration</strong>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Bot Status: <strong>Ready (Polling)</strong>
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Commands: /add, /status, /list, /pause, /resume, /remove
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Floating Toast Alerts */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

