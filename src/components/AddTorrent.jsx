import React, { useState, useRef } from 'react';
import { Link2, FileUp, Plus, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import api from '../api';

export default function AddTorrent({ onTorrentAdded, onNotify }) {
  const [tab, setTab] = useState('magnet'); // 'magnet' | 'file'
  const [magnet, setMagnet] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const handleAddMagnet = async (e) => {
    e.preventDefault();
    if (!magnet.trim()) {
      onNotify('Please enter a magnet URI', 'error');
      return;
    }

    if (!magnet.trim().startsWith('magnet:?')) {
      onNotify('Invalid magnet link: must begin with "magnet:?"', 'error');
      return;
    }

    try {
      setLoading(true);
      const res = await api.addMagnet(magnet.trim());
      setMagnet('');
      const torrentName = res?.torrent?.name || 'Torrent';
      onNotify(`Torrent queued: ${torrentName}`, 'success');
      if (onTorrentAdded && res?.torrent) onTorrentAdded(res.torrent);
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      onNotify('Please select a .torrent file to upload', 'error');
      return;
    }

    try {
      setLoading(true);
      const res = await api.uploadTorrentFile(selectedFile);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      const torrentName = res?.torrent?.name || selectedFile.name || 'Torrent';
      onNotify(`Torrent file queued: ${torrentName}`, 'success');
      if (onTorrentAdded && res?.torrent) onTorrentAdded(res.torrent);
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const onFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith('.torrent')) {
        onNotify('Only .torrent files are allowed', 'error');
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith('.torrent')) {
        onNotify('Only .torrent files are allowed', 'error');
        return;
      }
      setSelectedFile(file);
    }
  };

  return (
    <div className="panel add-torrent-container">
      <div className="panel-header">
        <div className="panel-title">
          <Plus size={20} color="var(--color-primary)" />
          <span>Add New Torrent</span>
        </div>

        <div className="add-type-toggle">
          <button
            type="button"
            className={`toggle-opt ${tab === 'magnet' ? 'active' : ''}`}
            onClick={() => setTab('magnet')}
          >
            <Link2 size={16} />
            <span>Magnet URI</span>
          </button>
          <button
            type="button"
            className={`toggle-opt ${tab === 'file' ? 'active' : ''}`}
            onClick={() => setTab('file')}
          >
            <FileUp size={16} />
            <span>.torrent File</span>
          </button>
        </div>
      </div>

      {tab === 'magnet' ? (
        <form onSubmit={handleAddMagnet}>
          <div className="input-row">
            <input
              type="text"
              className="form-input"
              placeholder="magnet:?xt=urn:btih:..."
              value={magnet}
              onChange={(e) => setMagnet(e.target.value)}
              disabled={loading}
            />
            <button type="submit" className="btn btn-primary" disabled={loading || !magnet.trim()}>
              {loading ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
              <span>Download</span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleFileUpload}>
          <div
            className={`file-dropzone ${dragOver ? 'dragover' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={onFileChange}
              accept=".torrent,application/x-bittorrent"
              style={{ display: 'none' }}
            />
            <FileUp size={36} color="var(--color-primary)" />
            {selectedFile ? (
              <div>
                <p style={{ fontWeight: 600, color: 'var(--text-main)' }}>{selectedFile.name}</p>
                <p className="stat-sub">{(selectedFile.size / 1024).toFixed(1)} KB — Ready to upload</p>
              </div>
            ) : (
              <div>
                <p style={{ fontWeight: 500 }}>Click to browse or drop a .torrent file here</p>
                <p className="stat-sub">Files up to configured limit supported</p>
              </div>
            )}
          </div>

          {selectedFile && (
            <div style={{ marginTop: '0.75rem', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? <Loader2 size={16} className="spin" /> : <FileUp size={16} />}
                <span>Upload & Start Download</span>
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}

