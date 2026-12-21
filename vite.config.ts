import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const isDemo = process.env.VITE_DEMO_MODE === 'true';

export default defineConfig({
  // VITE_BASE_PATH: './' makes the build relocatable (used by the on-box release).
  base: process.env.VITE_BASE_PATH || (isDemo ? '/pfsense-open-ui/' : '/'),
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  optimizeDeps: {
    include: ['@mui/icons-material'],
  },
  server: {
    allowedHosts: true,
    proxy: {
      '/api/v2': {
        target: process.env.VITE_DEV_PROXY_TARGET || 'https://192.168.1.1',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  preview: {
    allowedHosts: true,
  },
  build: {
    outDir: 'dist',
  },
});