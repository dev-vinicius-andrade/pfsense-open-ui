import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

/**
 * Dev-only Vite plugin that redirects all @mui/icons-material/Xxx sub-path
 * imports to the single barrel entry point. This prevents Vite dev server
 * from creating individual pre-bundled chunks per icon, which ad blockers
 * can block by filename (e.g. Analytics.js) causing a white screen.
 * Only active in dev mode; production builds use normal tree-shaking.
 */
function muiIconsBarrelPlugin(): Plugin {
  return {
    name: 'mui-icons-barrel',
    enforce: 'pre',
    apply: 'serve', // only in dev server, not in build
    resolveId(source) {
      if (source.startsWith('@mui/icons-material/')) {
        return '@mui/icons-material';
      }
      return null;
    },
  };
}

const isDemo = process.env.VITE_DEMO_MODE === 'true';

export default defineConfig({
  base: isDemo ? '/pfsense-open-ui/' : '/',
  plugins: [muiIconsBarrelPlugin(), react()],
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