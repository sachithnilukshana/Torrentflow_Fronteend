// In local development, Vite proxies /api to localhost:3000.
// In Vercel deployment, VITE_API_BASE_URL is set to your deployed backend (e.g. https://your-backend.onrender.com).
function resolveApiBaseUrl() {
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (!envUrl) return '/api';
  const clean = envUrl.replace(/\/$/, '');
  return clean.endsWith('/api') ? clean : `${clean}/api`;
}

export const BASE_URL = resolveApiBaseUrl();

export function getToken() {
  return localStorage.getItem('torrentflow_token') || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('torrentflow_token', token);
  } else {
    localStorage.removeItem('torrentflow_token');
  }
}

async function request(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    ...(options.headers || {})
  };

  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Do not set Content-Type for FormData (browser sets boundary automatically)
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      setToken(null);
    }
    throw new Error(data.error || `HTTP ${response.status}: Request failed`);
  }

  return data;
}

export const api = {
  login: (username, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    }),

  getMe: () => request('/auth/me'),

  getHealth: () => request('/health'),

  getTorrents: () => request('/torrents'),

  getSystemMetrics: () => request('/system/metrics'),

  addMagnet: (magnet) =>
    request('/torrents/magnet', {
      method: 'POST',
      body: JSON.stringify({ magnet })
    }),

  uploadTorrentFile: (file) => {
    const formData = new FormData();
    formData.append('torrent', file);
    return request('/torrents/file', {
      method: 'POST',
      body: formData
    });
  },

  pauseTorrent: (infoHash) =>
    request(`/torrents/${encodeURIComponent(infoHash)}/pause`, {
      method: 'POST'
    }),

  resumeTorrent: (infoHash) =>
    request(`/torrents/${encodeURIComponent(infoHash)}/resume`, {
      method: 'POST'
    }),

  boostTorrent: (infoHash) =>
    request(`/torrents/${encodeURIComponent(infoHash)}/boost`, {
      method: 'POST'
    }),

  removeTorrent: (infoHash, deleteFiles = false) =>
    request(`/torrents/${encodeURIComponent(infoHash)}?deleteFiles=${deleteFiles ? 'true' : 'false'}`, {
      method: 'DELETE'
    }),

  getDownloads: () => request('/downloads'),

  getMovies: () => request('/movies'),
  getMovie: (id) => request(`/movies/${encodeURIComponent(id)}`),
  findMovieByHash: (hash) => request(`/movies/by-hash/${encodeURIComponent(hash)}`),
  getMoviePlayback: (id) => request(`/movies/${encodeURIComponent(id)}/playback`).then((data) => ({ ...data, ...data })),
  getPublicWatchMovie: (accessKey) =>
    request(`/public/watch/${encodeURIComponent(accessKey)}`).then((data) => data.movie || data),

  getBackblazeB2Settings: () => request('/backblazeB2/settings'),

  setBackblazeB2AutoUpload: (autoUploadEnabled) =>
    request('/backblazeB2/settings', {
      method: 'PUT',
      body: JSON.stringify({ autoUploadEnabled })
    }),

  retryBackblazeB2Upload: (infoHash, filePath = null) =>
    request(`/torrents/${encodeURIComponent(infoHash)}/backblazeB2/retry`, {
      method: 'POST',
      body: JSON.stringify({ filePath })
    }),

  uploadToBackblazeB2: (filePath, infoHash = null) =>
    request('/backblazeB2/upload', {
      method: 'POST',
      body: JSON.stringify({ filePath, infoHash })
    })
};

export default api;

