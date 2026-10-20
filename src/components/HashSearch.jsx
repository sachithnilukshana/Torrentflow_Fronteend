import { useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api';

export default function HashSearch() {
  const [hash, setHash] = useState(''); const [result, setResult] = useState(null); const [loading, setLoading] = useState(false);
  const search = async (event) => { event?.preventDefault(); const normalized = hash.trim().toLowerCase(); if (!/^[a-f0-9]{40}$/.test(normalized)) return setResult({ error: 'Enter a valid 40-character hexadecimal v1 torrent info hash.' }); setLoading(true); try { const data = await api.findMovieByHash(normalized); setResult(data); if (data.state === 'playable') window.location.assign(`/movies/${encodeURIComponent(data.movie.id)}`); } catch (error) { setResult({ error: error.message }); } finally { setLoading(false); } };
  return <section className="panel"><div className="panel-header"><div className="panel-title"><Search size={20} /><span>Find a movie by torrent hash</span></div></div><form onSubmit={search} style={{ display: 'flex', gap: '0.5rem' }}><input aria-label="Torrent Info Hash" placeholder="Torrent Info Hash" value={hash} onChange={(event) => setHash(event.target.value)} style={{ flex: 1 }} /><button className="btn btn-primary" disabled={loading}>{loading ? 'Searching…' : 'Search'}</button></form>{result?.error && <p className="alert alert-error">{result.error}</p>}{result?.state === 'uploading' && <p className="stat-sub">Upload in progress{typeof result.upload?.progress === 'number' ? ` (${result.upload.progress}%)` : ''}. Playback is unavailable until B2 verifies it.</p>}{result?.state === 'failed' && <p className="alert alert-error">Upload failed: {result.upload?.error || 'Unknown error'}</p>}</section>;
}
