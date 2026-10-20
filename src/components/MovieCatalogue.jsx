import { useEffect, useState } from 'react';
import { Play, RefreshCw } from 'lucide-react';
import { api } from '../api';

export default function MovieCatalogue() {
  const [movies, setMovies] = useState([]); const [error, setError] = useState('');
  const load = () => api.getMovies().then((data) => { setMovies(data.movies || []); setError(''); }).catch((err) => setError(err.message));
  useEffect(() => { load(); }, []);
  return <section className="panel"><div className="panel-header"><div className="panel-title"><Play size={20} /><span>Movies</span></div><button className="btn btn-secondary btn-sm" onClick={load}><RefreshCw size={14} />Refresh</button></div>{error && <p className="alert alert-error">{error}</p>}{!error && movies.length === 0 && <p className="stat-sub">Verified Backblaze B2 uploads will appear here.</p>}{movies.map((movie) => <div key={movie.id} className="torrent-card" style={{ marginTop: '0.75rem' }}><strong>{movie.title}</strong><span className="stat-sub">{movie.filename} · {(movie.size / 1024 / 1024).toFixed(1)} MB</span><a className="btn btn-primary btn-sm" href={`/movies/${encodeURIComponent(movie.id)}`}><Play size={14} />Watch</a></div>)}</section>;
}
