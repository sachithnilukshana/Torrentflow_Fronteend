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
  Play,
  Activity,
  Wifi,
  ArrowUpDown,
  Settings,
  Check,
  X
} from 'lucide-react';
import api, { setToken, getBackendUrl, setBackendUrl } from '../api';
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

function formatUptime(seconds) {
  if (!seconds || seconds <= 0) return 'Just started';
  const s = Math.round(seconds);
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${s % 60}s`;
}

function getUsageColor(percent) {
  if (percent >= 85) return 'var(--color-danger)';
  if (percent >= 65) return 'var(--color-warning)';
  return 'var(--color-success)';
}

function getUsageColorBg(percent) {
  if (percent >= 85) return 'rgba(239, 68, 68, 0.15)';
  if (percent >= 65) return 'rgba(245, 158, 11, 0.15)';
  return 'rgba(16, 185, 129, 0.15)';
}

function pathBasename(str) {
  if (!str) return '/';
  const parts = str.split(/[\\/]/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : str;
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
  const [systemMetrics, setSystemMetrics] = useState(null);
  const [healthInfo, setHealthInfo] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [showServerModal, setShowServerModal] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState(() => getBackendUrl());
  const [testingServer, setTestingServer] = useState(false);
  const [serverStatusMsg, setServerStatusMsg] = useState('');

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
        if (data.stats.system) {
          setSystemMetrics(data.stats.system);
        }
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const fetchMetrics = async () => {
    try {
      const data = await api.getSystemMetrics();
      if (data?.metrics) {
        setSystemMetrics(data.metrics);
      }
    } catch (_) {
      // Ignore background metric poll errors
    }
  };

  const fetchHealth = async () => {
    try {
      const h = await api.getHealth();
      setHealthInfo(h);
      if (h?.stats?.system) {
        setSystemMetrics(h.stats.system);
      }
    } catch (err) {
      // Ignore health poll errors
    }
  };

  const handleSaveServerUrl = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    try {
      setTestingServer(true);
      setServerStatusMsg('');
      setBackendUrl(serverUrlInput);
      const h = await api.getHealth();
      setHealthInfo(h);
      setServerStatusMsg('Connected successfully to backend server!');
      addToast('Backend server updated & connected!', 'success');
      connectSocket();
      fetchTorrents();
      fetchMetrics();
    } catch (err) {
      setServerStatusMsg(`Connection failed: ${err.message}`);
      addToast(`Connection failed: ${err.message}`, 'error');
    } finally {
      setTestingServer(false);
    }
  };

  useEffect(() => {
    fetchTorrents();
    fetchHealth();
    fetchMetrics();

    // Periodic system metrics refresh (every 2.5s for real-time CPU/RAM/Disk/Network)
    const metricsTimer = setInterval(fetchMetrics, 2500);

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
        if (data.stats) {
          setStats(data.stats);
          if (data.stats.system) setSystemMetrics(data.stats.system);
        }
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

        if (progressData.system) {
          setSystemMetrics(progressData.system);
        }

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
      clearInterval(metricsTimer);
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
          <div className="socket-badge" onClick={() => setShowServerModal(true)} style={{ cursor: 'pointer' }} title="Click to view/change server address">
            <span className={`status-dot ${socketConnected ? 'online' : 'offline'}`} />
            <span>{socketConnected ? 'Realtime Connected' : 'Connecting...'}</span>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowServerModal(true)}
            title="Configure Backend Server Address (Oracle Cloud VPS)"
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Server size={14} />
            <span>Server</span>
          </button>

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
        {/* Oracle Cloud / Server Hardware Resources */}
        <section className="server-metrics-section">
          <div className="server-metrics-header">
            <div className="server-metrics-title">
              <Server size={18} color="var(--color-primary)" />
              <span>Oracle Cloud Server Resources</span>
            </div>
            <div className="server-metrics-badge">
              <span className="status-dot online" style={{ width: 7, height: 7 }} />
              <span>{systemMetrics?.host?.platform ? `${systemMetrics.host.platform.toUpperCase()} (${systemMetrics.host.arch})` : 'Live Host Monitoring'}</span>
            </div>
          </div>

          <div className="server-metrics-grid">
            {/* CPU Usage */}
            <div className="resource-card">
              <div className="resource-card-top">
                <div className="resource-label-group">
                  <span className="resource-label">CPU Usage</span>
                  <span className="resource-subtext">
                    {systemMetrics?.cpu?.cores || 1} Cores · {systemMetrics?.cpu?.model ? systemMetrics.cpu.model.slice(0, 22) : 'Host CPU'}
                  </span>
                </div>
                <div className="stat-icon-wrap" style={{ background: 'rgba(59, 130, 246, 0.15)', color: 'var(--color-primary)' }}>
                  <Cpu size={22} />
                </div>
              </div>
              <div className="resource-val-row">
                <span className="resource-value" style={{ color: getUsageColor(systemMetrics?.cpu?.percent ?? 0) }}>
                  {systemMetrics?.cpu?.percent ?? 0}%
                </span>
                <span
                  className="resource-detail-badge"
                  style={{
                    background: getUsageColorBg(systemMetrics?.cpu?.percent ?? 0),
                    color: getUsageColor(systemMetrics?.cpu?.percent ?? 0)
                  }}
                >
                  {(systemMetrics?.cpu?.percent ?? 0) >= 85 ? 'High Load' : (systemMetrics?.cpu?.percent ?? 0) >= 60 ? 'Moderate' : 'Optimal'}
                </span>
              </div>
              <div className="resource-bar-track">
                <div
                  className="resource-bar-fill"
                  style={{
                    width: `${Math.min(100, Math.max(3, systemMetrics?.cpu?.percent ?? 0))}%`,
                    backgroundColor: getUsageColor(systemMetrics?.cpu?.percent ?? 0)
                  }}
                />
              </div>
              <div className="resource-footer">
                <span>Load (1m, 5m, 15m)</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>
                  {systemMetrics?.cpu?.loadAvg ? systemMetrics.cpu.loadAvg.join(' · ') : '0.00 · 0.00 · 0.00'}
                </span>
              </div>
            </div>

            {/* RAM Usage */}
            <div className="resource-card">
              <div className="resource-card-top">
                <div className="resource-label-group">
                  <span className="resource-label">RAM Usage</span>
                  <span className="resource-subtext">
                    Free: {formatBytes(systemMetrics?.memory?.free)}
                  </span>
                </div>
                <div className="stat-icon-wrap" style={{ background: 'rgba(139, 92, 246, 0.15)', color: 'var(--color-purple)' }}>
                  <Layers size={22} />
                </div>
              </div>
              <div className="resource-val-row">
                <span className="resource-value" style={{ color: getUsageColor(systemMetrics?.memory?.percent ?? 0) }}>
                  {systemMetrics?.memory?.percent ?? 0}%
                </span>
                <span
                  className="resource-detail-badge"
                  style={{
                    background: getUsageColorBg(systemMetrics?.memory?.percent ?? 0),
                    color: getUsageColor(systemMetrics?.memory?.percent ?? 0)
                  }}
                >
                  {formatBytes(systemMetrics?.memory?.used)} / {formatBytes(systemMetrics?.memory?.total)}
                </span>
              </div>
              <div className="resource-bar-track">
                <div
                  className="resource-bar-fill"
                  style={{
                    width: `${Math.min(100, Math.max(3, systemMetrics?.memory?.percent ?? 0))}%`,
                    backgroundColor: getUsageColor(systemMetrics?.memory?.percent ?? 0)
                  }}
                />
              </div>
              <div className="resource-footer">
                <span>Node Process RSS</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>
                  {formatBytes(systemMetrics?.memory?.processRss || 0)}
                </span>
              </div>
            </div>

            {/* Disk Usage */}
            <div className="resource-card">
              <div className="resource-card-top">
                <div className="resource-label-group">
                  <span className="resource-label">Disk Storage</span>
                  <span className="resource-subtext">
                    {formatBytes(systemMetrics?.disk?.free)} Available
                  </span>
                </div>
                <div className="stat-icon-wrap" style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--color-success)' }}>
                  <HardDrive size={22} />
                </div>
              </div>
              <div className="resource-val-row">
                <span className="resource-value" style={{ color: getUsageColor(systemMetrics?.disk?.percent ?? 0) }}>
                  {systemMetrics?.disk?.percent ?? 0}%
                </span>
                <span
                  className="resource-detail-badge"
                  style={{
                    background: getUsageColorBg(systemMetrics?.disk?.percent ?? 0),
                    color: getUsageColor(systemMetrics?.disk?.percent ?? 0)
                  }}
                >
                  {formatBytes(systemMetrics?.disk?.used)} / {formatBytes(systemMetrics?.disk?.total)}
                </span>
              </div>
              <div className="resource-bar-track">
                <div
                  className="resource-bar-fill"
                  style={{
                    width: `${Math.min(100, Math.max(3, systemMetrics?.disk?.percent ?? 0))}%`,
                    backgroundColor: getUsageColor(systemMetrics?.disk?.percent ?? 0)
                  }}
                />
              </div>
              <div className="resource-footer">
                <span>Mount Path</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
                  {systemMetrics?.disk?.path ? pathBasename(systemMetrics.disk.path) : '/downloads'}
                </span>
              </div>
            </div>

            {/* Internet / Network Speed */}
            <div className="resource-card">
              <div className="resource-card-top">
                <div className="resource-label-group">
                  <span className="resource-label">Internet Speed</span>
                  <span className="resource-subtext">Live Server Throughput</span>
                </div>
                <div className="stat-icon-wrap" style={{ background: 'rgba(6, 182, 212, 0.15)', color: 'var(--color-cyan)' }}>
                  <Radio size={22} />
                </div>
              </div>
              <div className="network-rates-row">
                <div className="network-rate-item">
                  <span style={{ fontSize: '0.7rem', color: 'var(--color-cyan)', fontWeight: 600 }}>DOWNLOAD</span>
                  <span className="network-rate-val" style={{ color: 'var(--color-cyan)' }}>
                    ↓ {formatSpeed(systemMetrics?.network?.downloadSpeed ?? stats.downloadSpeed)}
                  </span>
                </div>
                <div className="network-rate-item" style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--color-purple)', fontWeight: 600 }}>UPLOAD</span>
                  <span className="network-rate-val" style={{ color: 'var(--color-purple)' }}>
                    ↑ {formatSpeed(systemMetrics?.network?.uploadSpeed ?? stats.uploadSpeed)}
                  </span>
                </div>
              </div>
              <div className="resource-bar-track" style={{ height: 4, marginTop: '0.2rem' }}>
                <div
                  className="resource-bar-fill"
                  style={{
                    width: `${Math.min(100, Math.max(3, (((systemMetrics?.network?.downloadSpeed ?? stats.downloadSpeed) || 0) / (20 * 1024 * 1024)) * 100))}%`,
                    backgroundColor: 'var(--color-cyan)'
                  }}
                />
              </div>
              <div className="resource-footer">
                <span>Total Bandwidth</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>
                  DL {formatBytes(systemMetrics?.network?.totalDownloaded)} · UL {formatBytes(systemMetrics?.network?.totalUploaded)}
                </span>
              </div>
            </div>
          </div>
        </section>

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
                <span>Oracle Cloud Engine & Host Specification</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
              {/* Host Machine */}
              <div style={{ background: 'var(--bg-input)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <Server size={18} color="var(--color-primary)" />
                  <strong style={{ fontSize: '0.9rem' }}>Oracle Cloud Host</strong>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Platform: <strong>{systemMetrics?.host?.platform ? `${systemMetrics.host.platform.toUpperCase()} (${systemMetrics.host.arch})` : 'Linux (Oracle Cloud)'}</strong>
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Hostname: <code>{systemMetrics?.host?.hostname || 'oracle-cloud-instance'}</code>
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  OS Release: {systemMetrics?.host?.release || 'Linux Kernel'}
                </p>
              </div>

              {/* Processor & Memory */}
              <div style={{ background: 'var(--bg-input)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <Cpu size={18} color="var(--color-cyan)" />
                  <strong style={{ fontSize: '0.9rem' }}>Processor & RAM</strong>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  CPU: <strong>{systemMetrics?.cpu?.model || 'Oracle Cloud Server Processor'}</strong>
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Cores: <strong>{systemMetrics?.cpu?.cores || 1}</strong> | Clock: {systemMetrics?.cpu?.speedMhz || 0} MHz
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  RAM: {formatBytes(systemMetrics?.memory?.used)} / {formatBytes(systemMetrics?.memory?.total)} ({systemMetrics?.memory?.percent ?? 0}%)
                </p>
              </div>

              {/* Download Storage */}
              <div style={{ background: 'var(--bg-input)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <HardDrive size={18} color="var(--color-success)" />
                  <strong style={{ fontSize: '0.9rem' }}>Download Storage & Disk</strong>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Disk Usage: <strong>{systemMetrics?.disk?.percent ?? 0}%</strong> ({formatBytes(systemMetrics?.disk?.used)} / {formatBytes(systemMetrics?.disk?.total)})
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Free Storage: <strong>{formatBytes(systemMetrics?.disk?.free)} Available</strong>
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Path: <code style={{ color: 'var(--text-main)', background: 'var(--bg-main)', padding: '0.1rem 0.3rem', borderRadius: 4 }}>{stats.downloadPath || './downloads'}</code>
                </p>
              </div>

              {/* Runtime & Uptime */}
              <div style={{ background: 'var(--bg-input)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <Clock size={18} color="var(--color-warning)" />
                  <strong style={{ fontSize: '0.9rem' }}>Runtime & Uptime</strong>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Host Uptime: <strong>{formatUptime(systemMetrics?.host?.uptimeSeconds || healthInfo?.uptime)}</strong>
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Node.js: <strong>{systemMetrics?.host?.nodeVersion || process.version || 'v20+'}</strong>
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Auto-upload to Backblaze B2: {healthInfo?.autoUpload ? 'Enabled' : 'Disabled'}
                </p>
              </div>

              {/* WebTorrent Engine */}
              <div style={{ background: 'var(--bg-input)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <Radio size={18} color="var(--color-cyan)" />
                  <strong style={{ fontSize: '0.9rem' }}>WebTorrent Engine</strong>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Backend Uptime: <strong>{healthInfo?.uptime ? `${Math.floor(healthInfo.uptime / 60)} mins` : 'Active'}</strong>
                </p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Hybrid BitTorrent / WebRTC client over TCP, uTP, and DHT
                </p>
              </div>

              {/* Telegram Integration */}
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

      {/* Backend Server Configuration Modal */}
      {showServerModal && (
        <div className="modal-overlay" onClick={() => setShowServerModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px', width: '90%' }}>
            <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Server size={20} color="var(--color-primary)" />
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Backend Server Connection</h3>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowServerModal(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem', lineHeight: '1.4' }}>
              Specify the address of your TorrentFlow Backend (e.g. your Oracle Cloud VPS public IP).
            </p>

            <form onSubmit={handleSaveServerUrl}>
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '0.4rem', display: 'block' }}>
                  Backend Server URL
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="http://YOUR_ORACLE_IP:3000"
                  value={serverUrlInput}
                  onChange={(e) => setServerUrlInput(e.target.value)}
                  style={{ width: '100%', fontSize: '0.85rem', padding: '0.55rem 0.75rem' }}
                />
                <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '4px', display: 'block' }}>
                  Leave blank to use the default relative <code>/api</code> route.
                </span>
              </div>

              {serverStatusMsg && (
                <div
                  style={{
                    padding: '0.6rem 0.8rem',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    marginBottom: '1rem',
                    background: serverStatusMsg.includes('success') ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                    color: serverStatusMsg.includes('success') ? 'var(--color-success)' : 'var(--color-danger)',
                    border: `1px solid ${serverStatusMsg.includes('success') ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`
                  }}
                >
                  {serverStatusMsg}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowServerModal(false)}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={testingServer}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  {testingServer ? (
                    <>
                      <span className="spin">⏳</span>
                      <span>Testing...</span>
                    </>
                  ) : (
                    <>
                      <Check size={14} />
                      <span>Test & Save Connection</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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

