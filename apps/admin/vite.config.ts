import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig, loadEnv } from 'vite';
import { withCsp } from '../../packages/utils/src/csp';

/** Adds the browser security policy (CSP) to the built dashboard: scripts only from itself; data only to the API and to storage (file uploads). */
function cspPlugin(env: Record<string, string>): Plugin {
  const extra = (env['VITE_CSP_EXTRA_HOSTS'] ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  return {
    name: 'portfolio-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        withCsp(html, {
          apiUrl: env['VITE_API_URL'],
          imageHosts: ['https://*.supabase.co', ...extra],
          connectHosts: ['https://*.supabase.co', ...extra],
          upgradeInsecure: env['VITE_APP_ENV'] === 'production',
        }),
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), tailwindcss(), cspPlugin(env)],
    server: {
      // In development the admin asks its own address for /api and Vite forwards it to the local API (no CORS needed).
      proxy: { '/api': 'http://localhost:8787' },
    },
  };
});
