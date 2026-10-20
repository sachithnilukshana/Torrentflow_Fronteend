import React, { useState } from 'react';
import { Search, Inbox, Filter } from 'lucide-react';
import TorrentCard from './TorrentCard';

export default function TorrentList({
  torrents = [],
  onNotify,
  onRefresh,
  onOpenBackblazeB2Upload
}) {
  const [filter, setFilter] = useState('all'); // 'all' | 'downloading' | 'completed' | 'paused' | 'queued'
  const [search, setSearch] = useState('');

  const filteredTorrents = torrents.filter((t) => {
    // Filter by tab
    if (filter === 'downloading' && !(t.status === 'downloading' || t.status === 'metadata')) {
      return false;
    }
    if (filter === 'completed' && t.status !== 'completed') {
      return false;
    }
    if (filter === 'paused' && t.status !== 'paused') {
      return false;
    }
    if (filter === 'queued' && t.status !== 'queued') {
      return false;
    }

    // Filter by search query
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = (t.name || '').toLowerCase().includes(q);
      const matchHash = (t.infoHash || '').toLowerCase().includes(q);
      return matchName || matchHash;
    }

    return true;
  });

  return (
    <div className="panel">
      {/* Filter and Search Bar */}
      <div className="filter-bar">
        <div className="filter-pills">
          <button
            type="button"
            className={`filter-pill ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({torrents.length})
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'downloading' ? 'active' : ''}`}
            onClick={() => setFilter('downloading')}
          >
            Downloading ({torrents.filter((t) => t.status === 'downloading' || t.status === 'metadata').length})
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'completed' ? 'active' : ''}`}
            onClick={() => setFilter('completed')}
          >
            Completed ({torrents.filter((t) => t.status === 'completed').length})
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'paused' ? 'active' : ''}`}
            onClick={() => setFilter('paused')}
          >
            Paused ({torrents.filter((t) => t.status === 'paused').length})
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'queued' ? 'active' : ''}`}
            onClick={() => setFilter('queued')}
          >
            Queued ({torrents.filter((t) => t.status === 'queued').length})
          </button>
        </div>

        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            className="form-input"
            placeholder="Search name or infoHash..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Torrent Cards */}
      {filteredTorrents.length === 0 ? (
        <div className="empty-state">
          <Inbox size={48} className="empty-icon" />
          <h3>No torrents found</h3>
          <p className="stat-sub">
            {search
              ? 'No downloads match your search query.'
              : filter !== 'all'
              ? `No torrents currently in "${filter}" status.`
              : 'Add your first magnet link or .torrent file above to begin.'}
          </p>
        </div>
      ) : (
        <div className="torrent-grid">
          {filteredTorrents.map((torrent) => (
            <TorrentCard
              key={torrent.infoHash}
              torrent={torrent}
              onNotify={onNotify}
              onRefresh={onRefresh}
              onOpenBackblazeB2Upload={onOpenBackblazeB2Upload}
            />
          ))}
        </div>
      )}
    </div>
  );
}

