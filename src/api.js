export function getBackendUrl() {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('torrentflow_backend_url');
    if (saved && saved.trim()) return saved.trim();
  }
  return import.meta.env.VITE_API_BASE_URL || '';
}

export function setBackendUrl(url) {
  if (typeof window !== 'undefined') {
    if (url && url.trim()) {
      localStorage.setItem('torrentflow_backend_url', url.trim());
    } else {
      localStorage.removeItem('torrentflow_backend_url');
    }
  }
}

export function resolveApiBaseUrl() {
  const backend = getBackendUrl();
  if (!backend) return '/api';
  const clean = backend.replace(/\/$/, '');
  return clean.endsWith('/api') ? clean : `${clean}/api`;
}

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

  const baseUrl = resolveApiBaseUrl();
  let response;
  try {
    response = await fetch(`${baseUrl}${endpoint}`, {
      ...options,
      headers
    });
  } catch (netErr) {
    throw new Error(
      `Cannot connect to backend server at ${baseUrl}. Ensure your Oracle Cloud VPS backend is running and accessible (or configure Server Settings).`
    );
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const text = await response.text().catch(() => '');
    if (text.includes('<!doctype') || text.includes('<html')) {
      throw new Error(
        'Backend server not reached: received HTML instead of JSON API response. Please set your Oracle Cloud VPS Backend URL in Server Settings (e.g. http://YOUR_VPS_IP:3000).'
      );
    }
    throw new Error(`Server returned non-JSON response (${response.status}): ${text.slice(0, 120)}`);
  }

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

