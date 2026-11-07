import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^.*torrentflow-player\/src\/(.*)/,
        replacement: path.resolve(__dirname, 'src/player/$1')
      },
      {
        find: '@player',
        replacement: path.resolve(__dirname, 'src/player')
      },
      {
        find: 'torrentflow-player',
        replacement: path.resolve(__dirname, 'src/player')
      }
    ]
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      },
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true
      }
    }
  }
});


