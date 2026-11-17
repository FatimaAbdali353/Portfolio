import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In development the website asks its own address for /api and Vite forwards it to the local API (no CORS needed).
    proxy: { '/api': 'http://localhost:8787' },
  },
});
