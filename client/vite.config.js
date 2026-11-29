import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Local API by default; set API_PROXY_TARGET to proxy elsewhere (e.g. to compare builds against real data)
const API_TARGET = process.env.API_PROXY_TARGET || 'http://localhost:5000';
const proxy = (extra = {}) => ({ target: API_TARGET, changeOrigin: true, secure: true, ...extra });

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': proxy(),
      '/uploads': proxy(),
      '/socket.io': proxy({ ws: true }),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Libraries change rarely: separate chunks stay cached across app deploys.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'vendor-react';
          if (id.includes('react-router')) return 'vendor-router';
          if (/socket\.io|engine\.io|@socket\.io/.test(id)) return 'vendor-socket';
          if (id.includes('axios')) return 'vendor-http';
          // ~130 KB gzipped, only requested by the 3D gallery page
          if (/[\\/]node_modules[\\/]three[\\/]/.test(id)) return 'vendor-three';
          return 'vendor';
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: false,
  },
});
