import React, { useState } from 'react';
import {
  Play,
  Pause,
  Trash2,
  ChevronDown,
  ChevronUp,
  Download,
  Upload,
  Users,
  Copy,
  Check,
  CloudUpload,
  ExternalLink,
  FileCode,
  HardDrive,
  Zap
} from 'lucide-react';
import api from '../api';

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

export default function TorrentCard({
  torrent,
  onNotify,
  onRefresh,
  onOpenBackblazeB2Upload
}) {
  const [showFiles, setShowFiles] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [retryingUploadPath, setRetryingUploadPath] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteFilesOnDisk, setDeleteFilesOnDisk] = useState(false);

  const copyInfoHash = () => {
    if (torrent.infoHash) {
      navigator.clipboard.writeText(torrent.infoHash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    }
  };

  const handlePause = async () => {
    try {
      setActionLoading(true);
      await api.pauseTorrent(torrent.infoHash);
      onNotify(`Paused "${torrent.name}"`, 'success');
      if (onRefresh) onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleResume = async () => {
    try {
      setActionLoading(true);
      await api.resumeTorrent(torrent.infoHash);
      onNotify(`Resumed "${torrent.name}"`, 'success');
      if (onRefresh) onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemove = async () => {
    try {
      setActionLoading(true);
      await api.removeTorrent(torrent.infoHash, deleteFilesOnDisk);
      setShowDeleteModal(false);
      onNotify(`Removed "${torrent.name}"`, 'success');
      if (onRefresh) onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleBoost = async () => {
    try {
      setActionLoading(true);
      await api.boostTorrent(torrent.infoHash);
      onNotify(`⚡ Swarm boosted! Trackers refreshed for "${torrent.name}"`, 'success');
      if (onRefresh) onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRetryUpload = async (filePath) => {
    try {
      setRetryingUploadPath(filePath);
      await api.retryBackblazeB2Upload(torrent.infoHash, filePath);
      onNotify('Backblaze B2 upload retry queued.', 'success');
      if (onRefresh) onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setRetryingUploadPath(null);
    }
  };

  const isCompleted = torrent.status === 'completed';
  const isPaused = torrent.status === 'paused';
  const isDownloading = torrent.status === 'downloading' || torrent.status === 'metadata';

  return (
    <div className="torrent-card">
      <div className="torrent-top">
        <div className="torrent-title-area">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span className={`status-badge ${torrent.status}`}>
              <span className={`status-dot ${isDownloading ? 'online' : isCompleted ? 'online' : 'offline'}`} />
              {torrent.status}
            </span>
            <span className="torrent-name" title={torrent.name}>
              {torrent.name}
            </span>
          </div>

          <div className="torrent-meta-row">
            <span className="info-hash" onClick={copyInfoHash} style={{ cursor: 'pointer' }} title="Click to copy hash">
              {torrent.infoHash ? `${torrent.infoHash.slice(0, 8)}...${torrent.infoHash.slice(-6)}` : 'Hash pending'}
              {copiedHash ? <Check size={12} style={{ marginLeft: 4, color: 'var(--color-success)' }} /> : <Copy size={12} style={{ marginLeft: 4 }} />}
            </span>

            <span>• Added {new Date(torrent.addedAt).toLocaleTimeString()}</span>

            {torrent.backblazeB2Url && (
              <a
                href={torrent.backblazeB2Url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-secondary"
                style={{ padding: '0.15rem 0.5rem', color: 'var(--color-cyan)', fontSize: '0.75rem' }}
              >
                <CloudUpload size={12} />
                <span>Backblaze B2 URL</span>
                <ExternalLink size={10} />
              </a>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="torrent-actions">
          {isDownloading && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleBoost}
              disabled={actionLoading}
              title="Boost Download Speed & Refresh Trackers"
              style={{ color: 'var(--color-cyan)', gap: '0.3rem' }}
            >
              <Zap size={14} />
              <span>Boost</span>
            </button>
          )}

          {isPaused ? (
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={handleResume}
              disabled={actionLoading}
              title="Resume Download"
            >
              <Play size={16} color="var(--color-success)" />
            </button>
          ) : isDownloading ? (
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={handlePause}
              disabled={actionLoading}
              title="Pause Download"
            >
              <Pause size={16} color="var(--color-warning)" />
            </button>
          ) : null}

          {isCompleted && (!torrent.backblazeB2Uploads || torrent.backblazeB2Uploads.length === 0) && !torrent.backblazeB2Url && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenBackblazeB2Upload(torrent)}
              title="Upload to Backblaze B2"
            >
              <CloudUpload size={14} color="var(--color-cyan)" />
              <span>Host</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-danger btn-icon"
            onClick={() => setShowDeleteModal(true)}
            disabled={actionLoading}
            title="Remove Torrent"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Progress Bar & Details */}
      <div className="progress-container">
        <div className="progress-track">
          <div
            className={`progress-fill ${isCompleted ? 'completed' : ''}`}
            style={{ width: `${Math.min(100, Math.max(0, torrent.progressPercent || 0))}%` }}
          />
        </div>

        <div className="progress-labels">
          <div style={{ display: 'flex', gap: '1rem' }}>
            <span>
              {formatBytes(torrent.downloadedSize)} / {formatBytes(torrent.totalSize)} ({torrent.progressPercent}%)
            </span>
            {isDownloading && (
              <>
                <span style={{ color: 'var(--color-cyan)' }}>
                  ⬇ {formatSpeed(torrent.downloadSpeed)}
                </span>
                <span style={{ color: 'var(--text-dim)' }}>
                  ⬆ {formatSpeed(torrent.uploadSpeed)}
                </span>
              </>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {isDownloading && (
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Users size={12} /> {torrent.peers} peers
              </span>
            )}
            {torrent.files && torrent.files.length > 0 && (
              <button
                type="button"
                className="files-toggle"
                onClick={() => setShowFiles(!showFiles)}
              >
                <span>{torrent.files.length} file{torrent.files.length > 1 ? 's' : ''}</span>
                {showFiles ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            )}
          </div>
        </div>
      </div>

      {torrent.errorMessage && (
        <div className="alert alert-error" style={{ fontSize: '0.78rem', padding: '0.5rem 0.75rem' }}>
          <span>Error: {torrent.errorMessage}</span>
        </div>
      )}

      {isCompleted && torrent.backblazeB2Uploads && torrent.backblazeB2Uploads.length > 0 && (
        <div
          style={{
            marginTop: '0.85rem',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '0.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem'
          }}
        >
          <strong style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Backblaze B2 uploads</strong>
          {torrent.backblazeB2Uploads.map((upload) => {
            const isRetrying = retryingUploadPath === upload.filePath;
            const isFinished = upload.status === 'completed';
            const isFailed = upload.status === 'failed';
            return (
              <div
                key={upload.filePath}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.55rem',
                  fontSize: '0.78rem'
                }}
              >
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }} title={upload.filename}>
                  {upload.filename}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
                  <span className={`status-badge ${upload.status}`} style={{ fontSize: '0.68rem' }}>
                    {upload.statusMessage || (upload.status === 'waiting' ? 'Queued' : upload.status === 'uploading' ? 'Uploading to Backblaze B2' : isFinished ? 'Upload complete' : 'Upload failed')}
                    {upload.status === 'uploading' && typeof upload.progress === 'number' ? ` ${upload.progress}%` : ''}
                  </span>
                  {isFinished && upload.url && (
                    <a
                      href={upload.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-sm btn-secondary"
                      style={{ padding: '0.15rem 0.4rem', fontSize: '0.7rem' }}
                    >
                      <ExternalLink size={11} />
                      <span>Link</span>
                    </a>
                  )}
                  {isFailed && (
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => handleRetryUpload(upload.filePath)}
                      disabled={isRetrying}
                      style={{ padding: '0.15rem 0.4rem', fontSize: '0.7rem' }}
                    >
                      <CloudUpload size={11} />
                      <span>{isRetrying ? 'Retrying...' : 'Retry'}</span>
                    </button>
                  )}
                </div>
                {isFailed && upload.error && (
                  <span style={{ width: '100%', color: 'var(--color-danger)' }}>{upload.error}</span>
                )}
                {upload.status === 'uploading' && (
                  <span style={{ width: '100%', color: 'var(--text-dim)' }}>
                    {typeof upload.uploadedBytes === 'number' ? `${formatBytes(upload.uploadedBytes)} / ${formatBytes(upload.totalBytes || upload.size || 0)}` : 'Preparing upload'}
                    {upload.uploadSpeed ? ` · ${(upload.uploadSpeed / 1024 / 1024).toFixed(2)} MB/s` : ''}
                    {Number.isFinite(upload.estimatedRemainingSeconds) ? ` · ETA ${Math.ceil(upload.estimatedRemainingSeconds)}s` : ''}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Files List Accordion */}
      {showFiles && torrent.files && torrent.files.length > 0 && (
        <div className="files-list">
          {torrent.files.map((file, idx) => (
            <div key={idx} className="file-item">
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                <FileCode size={14} color="var(--text-dim)" />
                <span>{file.name}</span>
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', flexShrink: 0 }}>
                {formatBytes(file.length)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Remove Confirmation Modal */}
      {showDeleteModal && (
        <div className="modal-overlay" onClick={() => setShowDeleteModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Remove Torrent</h3>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Are you sure you want to remove <strong>"{torrent.name}"</strong>?
            </p>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={deleteFilesOnDisk}
                onChange={(e) => setDeleteFilesOnDisk(e.target.checked)}
              />
              <span style={{ color: 'var(--color-danger)' }}>Also permanently delete downloaded files from disk</span>
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowDeleteModal(false)}
                disabled={actionLoading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleRemove}
                disabled={actionLoading}
              >
                Confirm Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

