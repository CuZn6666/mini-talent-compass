import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  cacheDir: process.env.CAP_URL ? '../../node_modules/.vite-test' : undefined,
  server: {
    strictPort: true,
    proxy: { '/odata': process.env.CAP_URL || 'http://127.0.0.1:4004' },
  },
});
