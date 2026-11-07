import React, { useState, useEffect, useCallback, Component } from 'react';
import { Player } from '../player';
import '../player/styles/player.css';
import { api } from '../api';
import {
  Film,
  Key,
  User,
  Clock,
  HardDrive,
  ArrowLeft,
  Download,
  Copy,
  Check,
  ShieldAlert,
  Play,
  PlayCircle,
  ExternalLink,
  Loader2,
  Tv,
  Sparkles,
  Share2,
  ShieldCheck,
  Volume2,
  Maximize2
} from 'lucide-react';

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

// React Error Boundary to prevent any blank screen crash
class PlayerErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    console.warn('[Netflix WatchPortal] Player notice:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: '3rem 2rem',
          textAlign: 'center',
          background: 'rgba(20, 20, 20, 0.95)',
          border: '1px solid rgba(229, 9, 20, 0.35)',
          borderRadius: '12px',
          color: '#e5e7eb',
          boxShadow: '0 20px 50px rgba(0,0,0,0.8)'
        }}>
          <PlayCircle size={52} style={{ marginBottom: '1rem', color: '#e50914' }} />
          <h3 style={{ margin: '0 0 0.5rem 0', color: '#ffffff', fontSize: '1.4rem', fontWeight: 700 }}>
            In-Browser Playback Notice
          </h3>
          <p style={{ maxWidth: '520px', margin: '0 auto 1.75rem auto', color: '#9ca3af', fontSize: '0.95rem', lineHeight: 1.6 }}>
            This movie container (.mkv with multi-channel audio) requires external hardware decoding in some browsers. You can download the file or stream it instantly in VLC, MPV, or PotPlayer.
          </p>
          {this.props.fallback}
        </div>
      );
    }
    return this.props.children;
  }
}

export default function WatchPortal({ onGoToAdmin }) {
  const [keyInput, setKeyInput] = useState('');
  const [currentKey, setCurrentKey] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const queryKey = params.get('key') || params.get('hash');
    if (queryKey) return queryKey;
    const pathMatch = window.location.pathname.match(/^\/(?:torrentflowcinema|torrenflowcinema|watch|cinema)(?:\/([a-zA-Z0-9_\-]+))?/i);
    return pathMatch && pathMatch[1] ? pathMatch[1] : '';
  });
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedVlc, setCopiedVlc] = useState(false);

  const loadMovie = useCallback(async (accessKey) => {
    const cleanKey = (accessKey || '').trim();
    if (!cleanKey) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.getPublicWatchMovie(cleanKey);
      const movieObj = data.movie || data;
      if (!movieObj || !movieObj.title) {
        throw new Error('Movie metadata could not be retrieved.');
      }
      setMovie(movieObj);

      // Keep key in URL and ensure clean pathname
      const url = new URL(window.location.href);
      if (!url.pathname.toLowerCase().startsWith('/torrentflowcinema') && !url.pathname.toLowerCase().startsWith('/torrenflowcinema')) {
        url.pathname = '/torrentflowcinema';
      }
      url.searchParams.set('key', cleanKey);
      window.history.replaceState({}, '', url.toString());
    } catch (err) {
      setMovie(null);
      setError(err.message || 'Invalid or expired Movie Access Key.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentKey) {
      void loadMovie(currentKey);
    }
  }, [currentKey, loadMovie]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!keyInput.trim()) return;
    setCurrentKey(keyInput.trim());
    void loadMovie(keyInput.trim());
  };

  const handleClearMovie = () => {
    setMovie(null);
    setCurrentKey('');
    setKeyInput('');
    setError('');
    const url = new URL(window.location.href);
    if (!url.pathname.toLowerCase().startsWith('/torrentflowcinema') && !url.pathname.toLowerCase().startsWith('/torrenflowcinema')) {
      url.pathname = '/torrentflowcinema';
    }
    url.searchParams.delete('key');
    url.searchParams.delete('hash');
    window.history.replaceState({}, '', url.toString());
  };

  const downloadUrl = movie?.directUrl || movie?.source?.src || '';

  const handleCopyLink = () => {
    if (!downloadUrl) return;
    const fullUrl = downloadUrl.startsWith('http') ? downloadUrl : window.location.origin + downloadUrl;
    navigator.clipboard.writeText(fullUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const handleCopyVlcCommand = () => {
    if (!downloadUrl) return;
    const fullUrl = downloadUrl.startsWith('http') ? downloadUrl : window.location.origin + downloadUrl;
    navigator.clipboard.writeText(fullUrl).then(() => {
      setCopiedVlc(true);
      setTimeout(() => setCopiedVlc(false), 2500);
    });
  };

  // Clean formatted title (stripping noisy tracker prefixes if any)
  const displayTitle = movie?.title
    ? movie.title.replace(/^www\.[a-zA-Z0-9.-]+\s*-\s*/i, '')
    : 'Featured Movie';

  return (
    <div style={{
      minHeight: '100vh',
      background: '#141414',
      color: '#ffffff',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      position: 'relative',
      overflowX: 'hidden'
    }}>
      {/* Netflix Top Navigation Bar */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '1.25rem 3rem',
        background: 'linear-gradient(180deg, rgba(0,0,0,0.95) 0%, rgba(20,20,20,0.85) 75%, transparent 100%)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        backdropFilter: 'blur(10px)'
      }}>
        {/* Netflix Red Brand */}
        <div
          style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', cursor: 'pointer' }}
          onClick={handleClearMovie}
          title="Return to Home"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{
              color: '#e50914',
              fontSize: '1.85rem',
              fontWeight: 900,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              fontFamily: "'Impact', 'Arial Black', sans-serif",
              textShadow: '0 2px 14px rgba(229, 9, 20, 0.45)'
            }}>
              TORRENTFLOW
            </span>
            <span style={{
              background: '#e50914',
              color: '#ffffff',
              fontSize: '0.7rem',
              fontWeight: 800,
              padding: '2px 7px',
              borderRadius: '3px',
              letterSpacing: '0.08em',
              textTransform: 'uppercase'
            }}>
              CINEMA
            </span>
          </div>

          <div style={{ display: 'none', md: 'flex', alignItems: 'center', gap: '1.25rem', marginLeft: '1rem' }}>
            <span style={{ color: '#e5e7eb', fontSize: '0.9rem', fontWeight: 600 }}>Home</span>
            <span style={{ color: '#9ca3af', fontSize: '0.9rem', fontWeight: 500 }}>Movies</span>
            <span style={{ color: '#9ca3af', fontSize: '0.9rem', fontWeight: 500 }}>Telegram Streams</span>
          </div>
        </div>

        {/* Right Header Navigation Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {movie && (
            <button
              onClick={handleClearMovie}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                color: '#ffffff',
                padding: '8px 16px',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '0.85rem',
                fontWeight: 600,
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'; }}
            >
              <ArrowLeft size={16} /> Change Hash Key
            </button>
          )}

          {onGoToAdmin && (
            <button
              onClick={onGoToAdmin}
              style={{
                background: 'transparent',
                border: '1px solid #e50914',
                color: '#e50914',
                padding: '8px 18px',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '0.85rem',
                fontWeight: 700,
                letterSpacing: '0.02em',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#e50914';
                e.currentTarget.style.color = '#ffffff';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = '#e50914';
              }}
            >
              Admin Portal
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ maxWidth: movie ? '1360px' : '720px', margin: '0 auto', padding: movie ? '1.5rem 2rem 4rem' : '3.5rem 1.5rem' }}>
        {loading ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '60vh',
            gap: '1.25rem'
          }}>
            <div style={{ position: 'relative' }}>
              <Loader2 size={54} color="#e50914" className="spin" />
            </div>
            <p style={{ color: '#e5e7eb', fontSize: '1.2rem', fontWeight: 600, letterSpacing: '-0.01em' }}>
              Decrypting and connecting to TorrentFlow stream...
            </p>
            <span style={{ color: '#9ca3af', fontSize: '0.85rem' }}>Verifying Telegram Authorization Token</span>
          </div>
        ) : movie ? (
          /* ==========================================================
             NETFLIX THEATER MODE (Movie Found & Ready)
             ========================================================== */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {/* Ambient Ambilight Glow behind Video */}
            <div style={{ position: 'relative' }}>
              <div
                className="netflix-ambient-glow"
                style={{
                  position: 'absolute',
                  inset: '-20px -30px',
                  background: 'radial-gradient(circle at 50% 50%, rgba(229, 9, 20, 0.28) 0%, rgba(18, 18, 24, 0.6) 60%, transparent 80%)',
                  filter: 'blur(70px)',
                  opacity: 0.65,
                  pointerEvents: 'none',
                  zIndex: 0
                }}
              />

              {/* Theater Video Player Box */}
              <div style={{
                position: 'relative',
                zIndex: 1,
                borderRadius: '12px',
                overflow: 'hidden',
                background: '#000000',
                boxShadow: '0 30px 90px rgba(0, 0, 0, 0.95), 0 0 0 1px rgba(255, 255, 255, 0.08)',
                aspectRatio: '16 / 9',
                maxHeight: '78vh'
              }}>
                <PlayerErrorBoundary
                  fallback={
                    <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                      <a
                        href={downloadUrl}
                        download={movie.filename}
                        style={{
                          background: '#e50914',
                          color: '#ffffff',
                          padding: '14px 24px',
                          borderRadius: '6px',
                          textDecoration: 'none',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          boxShadow: '0 6px 20px rgba(229, 9, 20, 0.4)'
                        }}
                      >
                        <Download size={18} /> Download Movie ({formatBytes(movie.size)})
                      </a>
                      <button
                        onClick={handleCopyLink}
                        style={{
                          background: 'rgba(255, 255, 255, 0.15)',
                          border: '1px solid rgba(255, 255, 255, 0.3)',
                          color: '#ffffff',
                          padding: '14px 24px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px'
                        }}
                      >
                        {copied ? <Check size={18} color="#46d369" /> : <Copy size={18} />}
                        {copied ? 'Link Copied!' : 'Copy Streaming Link (VLC)'}
                      </button>
                    </div>
                  }
                >
                  {movie.source?.src ? (
                    <Player
                      config={{
                        title: displayTitle,
                        source: movie.source,
                        subtitles: movie.subtitles || []
                      }}
                      fill
                    />
                  ) : (
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      height: '100%',
                      color: '#9ca3af',
                      gap: '1rem'
                    }}>
                      <ShieldAlert size={48} color="#e50914" />
                      <p>Stream source URL could not be resolved.</p>
                    </div>
                  )}
                </PlayerErrorBoundary>
              </div>
            </div>

            {/* Netflix Hero Movie Information & Actions */}
            <div style={{
              background: 'linear-gradient(180deg, rgba(30,30,30,0.6) 0%, rgba(20,20,20,0.95) 100%)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '16px',
              padding: '2.25rem',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.7)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.75rem'
            }}>
              {/* Row 1: Netflix Badges Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <span style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: '#e50914',
                  color: '#ffffff',
                  fontSize: '0.75rem',
                  fontWeight: 900,
                  letterSpacing: '0.08em',
                  padding: '3px 8px',
                  borderRadius: '3px',
                  textTransform: 'uppercase'
                }}>
                  <Sparkles size={12} /> TORRENTFLOW ORIGINAL
                </span>

                <span style={{ color: '#46d369', fontWeight: 800, fontSize: '1rem' }}>
                  98% Match
                </span>

                <span style={{ color: '#d1d5db', fontSize: '0.95rem', fontWeight: 600 }}>
                  2026
                </span>

                <span style={{
                  border: '1px solid rgba(255, 255, 255, 0.4)',
                  padding: '1px 6px',
                  borderRadius: '3px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: '#e5e7eb'
                }}>
                  16+
                </span>

                <span style={{
                  border: '1px solid rgba(255, 255, 255, 0.4)',
                  padding: '1px 6px',
                  borderRadius: '3px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: '#e5e7eb'
                }}>
                  1080p FULL HD
                </span>

                <span style={{
                  border: '1px solid rgba(255, 255, 255, 0.4)',
                  padding: '1px 6px',
                  borderRadius: '3px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: '#e5e7eb'
                }}>
                  5.1 AUDIO
                </span>

                {movie.uploadedBy && (
                  <div style={{
                    marginLeft: 'auto',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    background: 'rgba(59, 130, 246, 0.15)',
                    border: '1px solid rgba(59, 130, 246, 0.35)',
                    padding: '6px 14px',
                    borderRadius: '20px',
                    color: '#60a5fa',
                    fontSize: '0.85rem',
                    fontWeight: 600
                  }}>
                    <ShieldCheck size={16} color="#60a5fa" />
                    <span>Uploaded by: <strong style={{ color: '#ffffff' }}>{movie.uploadedBy.displayName || 'Telegram Member'}</strong></span>
                  </div>
                )}
              </div>

              {/* Title & Metadata */}
              <div>
                <h1 style={{
                  fontSize: '2.5rem',
                  fontWeight: 900,
                  margin: '0 0 0.5rem 0',
                  color: '#ffffff',
                  letterSpacing: '-0.03em',
                  lineHeight: 1.2
                }}>
                  {displayTitle}
                </h1>
                <p style={{ margin: 0, color: '#9ca3af', fontSize: '0.95rem', wordBreak: 'break-all' }}>
                  {movie.filename}
                </p>
              </div>

              {/* Row 2: Big Netflix Action Buttons */}
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                {downloadUrl && (
                  <a
                    href={downloadUrl}
                    download={movie.filename}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      background: '#ffffff',
                      color: '#000000',
                      padding: '12px 26px',
                      borderRadius: '6px',
                      textDecoration: 'none',
                      fontSize: '1rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 14px rgba(255, 255, 255, 0.25)',
                      transition: 'transform 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.03)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
                  >
                    <Download size={18} /> Download Movie ({formatBytes(movie.size)})
                  </a>
                )}

                {downloadUrl && (
                  <button
                    onClick={handleCopyLink}
                    style={{
                      background: 'rgba(109, 109, 110, 0.7)',
                      border: 'none',
                      color: '#ffffff',
                      padding: '12px 24px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '0.95rem',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      transition: 'background 0.2s'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(109, 109, 110, 0.9)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(109, 109, 110, 0.7)'; }}
                  >
                    {copied ? <Check size={18} color="#46d369" /> : <Copy size={18} />}
                    {copied ? 'Direct Link Copied!' : 'Copy Direct Stream URL (VLC / MPV)'}
                  </button>
                )}

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  padding: '8px 16px',
                  borderRadius: '6px',
                  marginLeft: 'auto'
                }}>
                  <Key size={16} color="#fbbf24" />
                  <span style={{ fontSize: '0.85rem', color: '#9ca3af' }}>Hash Key:</span>
                  <code style={{ color: '#fbbf24', fontWeight: 700, fontSize: '0.9rem' }}>{movie.accessKey}</code>
                </div>
              </div>

              {/* Row 3: Netflix 2-Column Info & Specs Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '1.5rem',
                paddingTop: '1.5rem',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)'
              }}>
                {/* Column 1: Stream & Audio Specifications */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid rgba(255, 255, 255, 0.05)',
                  borderRadius: '10px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem'
                }}>
                  <h4 style={{ margin: 0, fontSize: '0.95rem', color: '#e5e7eb', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Tv size={16} color="#e50914" /> Streaming & Audio Specifications
                  </h4>
                  <div style={{ fontSize: '0.85rem', color: '#9ca3af', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div>• <strong>Video Format:</strong> Matroska container (x264 High Profile / 1080p)</div>
                    <div>• <strong>Audio Codec:</strong> AAC Stereo & 5.1 Multi-channel clean audio</div>
                    <div>• <strong>CDN Delivery:</strong> High-speed Backblaze B2 Object Cloud</div>
                    <div>• <strong>External Players:</strong> Compatible with VLC, IINA, PotPlayer, MPV</div>
                  </div>
                </div>

                {/* Column 2: Security & Retention Policy */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid rgba(255, 255, 255, 0.05)',
                  borderRadius: '10px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem'
                }}>
                  <h4 style={{ margin: 0, fontSize: '0.95rem', color: '#e5e7eb', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Clock size={16} color="#fbbf24" /> Privacy & Cloud Storage Policy
                  </h4>
                  <div style={{ fontSize: '0.85rem', color: '#9ca3af', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div>• <strong>Access Control:</strong> Protected by unique Telegram Hash Key</div>
                    <div>• <strong>Local Disk:</strong> Automatically deleted immediately after upload</div>
                    <div>• <strong>Cloud Expiry:</strong> Automatically purged from Backblaze B2 after <strong>2 Days</strong></div>
                    <div>• <strong>Bandwidth:</strong> High-bandwidth direct pipe with resume support</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ==========================================================
             NETFLIX HERO LANDING & KEY ENTRY (No Movie Loaded)
             ========================================================== */
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            {/* Netflix Hero Card */}
            <div style={{
              width: '100%',
              padding: '3rem 2rem',
              borderRadius: '20px',
              background: 'radial-gradient(ellipse at center, rgba(229, 9, 20, 0.15) 0%, rgba(20, 20, 20, 0.95) 75%)',
              border: '1px solid rgba(229, 9, 20, 0.25)',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9)',
              marginBottom: '3rem'
            }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(229, 9, 20, 0.18)',
                border: '1px solid rgba(229, 9, 20, 0.4)',
                padding: '6px 16px',
                borderRadius: '30px',
                color: '#e50914',
                fontSize: '0.85rem',
                fontWeight: 700,
                letterSpacing: '0.05em',
                marginBottom: '1.5rem',
                textTransform: 'uppercase'
              }}>
                <Sparkles size={14} /> Telegram Torrent Cloud Theater
              </div>

              <h1 style={{
                fontSize: 'clamp(2.2rem, 5vw, 3.4rem)',
                fontWeight: 900,
                letterSpacing: '-0.03em',
                margin: '0 0 1rem 0',
                lineHeight: 1.15,
                color: '#ffffff'
              }}>
                Unlimited Movies, TV Shows & Torrents.
              </h1>

              <p style={{
                color: '#d1d5db',
                fontSize: '1.15rem',
                maxWidth: '560px',
                margin: '0 auto 2.25rem auto',
                lineHeight: 1.6
              }}>
                Enter the private <strong style={{ color: '#e50914' }}>Telegram Hash Key</strong> provided by your TorrentFlow bot to stream your movie instantly.
              </p>

              {/* Netflix Red Search Bar Form */}
              <form onSubmit={handleSearchSubmit} style={{ maxWidth: '580px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', flex: 1, minWidth: '260px' }}>
                    <input
                      type="text"
                      placeholder="e.g. TF-819F82993962"
                      value={keyInput}
                      onChange={(e) => setKeyInput(e.target.value)}
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        padding: '16px 20px 16px 46px',
                        fontSize: '1.05rem',
                        background: 'rgba(0, 0, 0, 0.75)',
                        border: '1px solid rgba(255, 255, 255, 0.3)',
                        borderRadius: '6px',
                        color: '#ffffff',
                        outline: 'none',
                        fontWeight: 600,
                        letterSpacing: '0.04em'
                      }}
                      autoFocus
                    />
                    <Key size={18} color="#9ca3af" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !keyInput.trim()}
                    style={{
                      padding: '16px 32px',
                      fontSize: '1.05rem',
                      fontWeight: 800,
                      borderRadius: '6px',
                      background: '#e50914',
                      color: '#ffffff',
                      border: 'none',
                      cursor: loading || !keyInput.trim() ? 'not-allowed' : 'pointer',
                      opacity: loading || !keyInput.trim() ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      boxShadow: '0 8px 24px rgba(229, 9, 20, 0.45)',
                      transition: 'background 0.2s, transform 0.15s'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = '#f40612'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = '#e50914'; }}
                  >
                    {loading ? 'Verifying...' : 'Stream Now >'}
                  </button>
                </div>

                {/* Quick 1-Click Recent Movie Shortcut */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '0.85rem', color: '#9ca3af' }}>
                  <span>Recent Upload:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setKeyInput('TF-819F82993962');
                      setCurrentKey('TF-819F82993962');
                      void loadMovie('TF-819F82993962');
                    }}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                      color: '#fbbf24',
                      padding: '4px 10px',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '0.8rem'
                    }}
                  >
                    TF-819F82993962 (Scene 2026) 🍿
                  </button>
                </div>
              </form>

              {error && (
                <div style={{
                  margin: '1.75rem auto 0 auto',
                  maxWidth: '580px',
                  padding: '14px 18px',
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  borderRadius: '8px',
                  color: '#fca5a5',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  textAlign: 'left',
                  fontSize: '0.9rem'
                }}>
                  <ShieldAlert size={20} style={{ flexShrink: 0 }} />
                  <span>{error}</span>
                </div>
              )}
            </div>

            {/* 3 Value Proposition Columns */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1.5rem',
              width: '100%',
              textAlign: 'left'
            }}>
              <div style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                padding: '1.5rem',
                borderRadius: '12px'
              }}>
                <div style={{ color: '#e50914', marginBottom: '0.75rem' }}><Tv size={26} /></div>
                <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', color: '#ffffff', fontWeight: 700 }}>
                  High-Speed Cloud Stream
                </h3>
                <p style={{ margin: 0, color: '#9ca3af', fontSize: '0.85rem', lineHeight: 1.5 }}>
                  Torrents download to cloud storage, allowing smooth, buffer-free playback without running heavy BitTorrent clients on your device.
                </p>
              </div>

              <div style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                padding: '1.5rem',
                borderRadius: '12px'
              }}>
                <div style={{ color: '#60a5fa', marginBottom: '0.75rem' }}><Share2 size={26} /></div>
                <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', color: '#ffffff', fontWeight: 700 }}>
                  Telegram Bot Powered
                </h3>
                <p style={{ margin: 0, color: '#9ca3af', fontSize: '0.85rem', lineHeight: 1.5 }}>
                  Send any torrent file or magnet link to your bot. As soon as download completes, it uploads to Backblaze and sends your private key.
                </p>
              </div>

              <div style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                padding: '1.5rem',
                borderRadius: '12px'
              }}>
                <div style={{ color: '#fbbf24', marginBottom: '0.75rem' }}><Clock size={26} /></div>
                <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', color: '#ffffff', fontWeight: 700 }}>
                  Auto-Cleaning in 2 Days
                </h3>
                <p style={{ margin: 0, color: '#9ca3af', fontSize: '0.85rem', lineHeight: 1.5 }}>
                  Local disk files are deleted immediately after upload, and Backblaze B2 files are automatically purged after 48 hours for complete privacy.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
