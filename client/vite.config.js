import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Local API by default; set API_PROXY_TARGET to proxy elsewhere (e.g. to compare builds against real data)
const API_TARGET = process.env.API_PROXY_TARGET || 'http://localhost:5000';
const proxy = (extra = {}) => ({ target: API_TARGET, changeOrigin: true, secure: true, ...extra });

/** Serves /api/card (a Vercel function in production) on the dev server, from the local API's data. */
function shareCardsInDev() {
  return {
    name: 'artbid-share-cards-dev',
    configureServer(server) {
      server.middlewares.use('/api/card', async (req, res) => {
        try {
          const { cardResponse } = await server.ssrLoadModule('/api/_card.js');
          const query = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams);
          const { body, headers } = await cardResponse({ query, siteOrigin: `http://${req.headers.host}`, apiOrigin: API_TARGET });
          res.writeHead(200, { ...headers, 'Cache-Control': 'no-store' });
          res.end(body);
        } catch (err) {
          server.config.logger.error(`share card failed: ${err.stack ?? err}`);
          res.writeHead(500).end();
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), shareCardsInDev()],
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
