import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The web client talks only to /api on the server (keys never reach the browser).
// In dev, proxy those calls to the server on :5174.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:5174',
      '/health': 'http://127.0.0.1:5174',
    },
  },
});
