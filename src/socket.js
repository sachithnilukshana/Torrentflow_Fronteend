import { io } from 'socket.io-client';
import { getToken, getBackendUrl } from './api.js';

let socket = null;

export function getSocket() {
  return socket;
}

export function connectSocket(token = null, callbacks = {}) {
  const authToken = token || getToken();

  if (socket) {
    socket.disconnect();
  }

  // Resolve socket endpoint: localStorage backend URL -> VITE_SOCKET_URL -> VITE_API_BASE_URL -> '/'
  const configuredBackend = getBackendUrl();
  const rawApi = (configuredBackend || import.meta.env.VITE_API_BASE_URL || '').replace(/\/api\/?$/, '');
  const socketUrl = import.meta.env.VITE_SOCKET_URL || rawApi || '/';
  socket = io(socketUrl, {
    auth: {
      token: authToken
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 20,
    reconnectionDelay: 1000
  });

  if (callbacks.onConnect) socket.on('connect', callbacks.onConnect);
  if (callbacks.onDisconnect) socket.on('disconnect', callbacks.onDisconnect);
  if (callbacks.onConnectError) socket.on('connect_error', callbacks.onConnectError);
  if (callbacks.onSnapshot) socket.on('torrent:snapshot', callbacks.onSnapshot);
  if (callbacks.onProgress) socket.on('torrent:progress', callbacks.onProgress);
  if (callbacks.onCompleted) socket.on('torrent:completed', callbacks.onCompleted);
  if (callbacks.onError) socket.on('torrent:error', callbacks.onError);
  if (callbacks.onUploadProgress) socket.on('upload:progress', callbacks.onUploadProgress);
  if (callbacks.onUploadCompleted) socket.on('upload:completed', callbacks.onUploadCompleted);
  if (callbacks.onUploadError) socket.on('upload:error', callbacks.onUploadError);

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export default {
  getSocket,
  connectSocket,
  disconnectSocket
};

