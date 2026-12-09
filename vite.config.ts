import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import liveToken from './api/live-token';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const name of ['GEMINI_API_KEY', 'TARDIS_ACCESS_TOKEN', 'GEMINI_LIVE_MODEL']) {
    if (!process.env[name] && env[name]) process.env[name] = env[name];
  }
  return {
    server: { port: 3000, host: '127.0.0.1' },
    plugins: [react(), {
      name: 'private-live-token',
      configureServer(server) {
        server.middlewares.use('/api/live-token', (req, res) => { void liveToken(req, res); });
      }
    }],
    resolve: { alias: { '@': path.dirname(fileURLToPath(import.meta.url)) } }
  };
});
