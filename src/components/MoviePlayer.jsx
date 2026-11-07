import { useCallback, useEffect, useRef, useState } from 'react';
import { Player } from '../player';
import '../player/styles/player.css';
import { api } from '../api';

export default function MoviePlayer({ movieId }) {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');
  const refreshed = useRef(false);

  const load = useCallback(() => {
    api
      .getMoviePlayback(movieId)
      .then((data) => {
        setConfig(data);
        setError('');
      })
      .catch((err) => setError(err.message));
  }, [movieId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) {
    return <main className="login-container"><p>{error}</p></main>;
  }

  if (!config) {
    return <main className="login-container"><p>Loading movie...</p></main>;
  }

  return (
    <main style={{ minHeight: '100vh', background: '#06080d' }}>
      <Player
        config={config}
        fill
        onError={({ message }) => {
          if (!refreshed.current && /401|expired|token/i.test(message)) {
            refreshed.current = true;
            void load();
          }
        }}
      />
    </main>
  );
}
