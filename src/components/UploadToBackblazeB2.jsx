import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CloudUpload,
  Copy,
  ExternalLink,
  File,
  Folder,
  Loader2,
  RefreshCw
} from 'lucide-react';
import api from '../api';

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

export default function UploadToBackblazeB2({ onNotify }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(null);
  const [uploadResult, setUploadResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [settings, setSettings] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const fetchFiles = async () => {
    try {
      setLoading(true);
      const res = await api.getDownloads();
      setFiles(res.files || []);
    } catch (err) {
      onNotify(`Failed to list completed files: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await api.getBackblazeB2Settings();
      setSettings(res.settings || null);
    } catch (err) {
      onNotify(`Failed to load Backblaze B2 settings: ${err.message}`, 'error');
    }
  };

  useEffect(() => {
    void fetchFiles();
    void fetchSettings();
  }, []);

  const handleAutoUploadChange = async (event) => {
    try {
      setSavingSettings(true);
      const res = await api.setBackblazeB2AutoUpload(event.target.checked);
      setSettings(res.settings || null);
      onNotify(res.message || 'Backblaze B2 automatic-upload setting saved.', 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpload = async (filePath) => {
    try {
      setUploadingFile(filePath);
      setUploadResult(null);
      const res = await api.uploadToBackblazeB2(filePath);
      setUploadResult(res.upload);
      onNotify(`Uploaded ${res.upload.filename} to Backblaze B2.`, 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setUploadingFile(null);
    }
  };

  const copyUrl = (url) => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title">
          <CloudUpload size={20} color="var(--color-cyan)" />
          <span>Completed Downloads & Backblaze B2 Uploader</span>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={fetchFiles} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'spin' : ''} />
          <span>Refresh Files</span>
        </button>
      </div>

      <div
        style={{
          marginBottom: '1.25rem', padding: '0.9rem 1rem', borderRadius: 'var(--radius-md)',
          background: 'var(--bg-input)', border: '1px solid var(--border-subtle)'
        }}
      >
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', cursor: savingSettings ? 'wait' : 'pointer' }}>
          <input
            type="checkbox"
            checked={Boolean(settings?.autoUploadEnabled)}
            disabled={savingSettings || !settings}
            onChange={handleAutoUploadChange}
            style={{ marginTop: '0.2rem' }}
          />
          <span>
            <strong style={{ display: 'block', fontSize: '0.88rem' }}>Automatically upload completed torrent files</strong>
            <span className="stat-sub">Files upload one at a time only after WebTorrent confirms completion. Failed files can be retried on their torrent card.</span>
          </span>
        </label>
        {settings && !settings.backblazeB2Configured && (
          <div className="alert alert-error" style={{ marginTop: '0.75rem', fontSize: '0.8rem', padding: '0.55rem 0.7rem' }}>
            <AlertCircle size={14} />
            B2_API_TOKEN is not configured, so no upload will start until you add an account token in backend/.env and restart the backend.
          </div>
        )}
      </div>

      {uploadResult && (
        <div className="alert alert-success" style={{ marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Check size={18} />
            <span><strong>{uploadResult.filename}</strong> is ready to share.</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <a href={uploadResult.url} target="_blank" rel="noreferrer" className="btn btn-sm btn-primary">
              <span>View</span><ExternalLink size={12} />
            </a>
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => copyUrl(uploadResult.url)}>
              {copied ? <Check size={12} color="var(--color-success)" /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy Link'}</span>
            </button>
          </div>
        </div>
      )}

      {files.length === 0 ? (
        <div className="empty-state">
          <File size={40} className="empty-icon" />
          <h4>No completed files in downloads directory</h4>
          <p className="stat-sub">Completed torrent downloads will appear here ready to upload to Backblaze B2.</p>
        </div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>File / Folder Name</th><th>Size</th><th>Modified</th><th style={{ textAlign: 'right' }}>Backblaze B2 Action</th></tr></thead>
            <tbody>
              {files.map((file) => {
                const isUploading = uploadingFile === file.relativePath;
                return (
                  <tr key={file.relativePath}>
                    <td><div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {file.isDir ? <Folder size={16} color="var(--color-primary)" /> : <File size={16} color="var(--text-muted)" />}
                      <span style={{ fontWeight: 500 }}>{file.name}</span>
                    </div></td>
                    <td>{file.isDir ? 'Directory' : formatBytes(file.size)}</td>
                    <td style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>{new Date(file.modifiedAt).toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleUpload(file.relativePath)} disabled={isUploading || file.isDir}>
                        {isUploading ? <><Loader2 size={14} className="spin" /><span>Uploading...</span></> : <><CloudUpload size={14} color="var(--color-cyan)" /><span>Upload to Backblaze B2</span></>}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}




