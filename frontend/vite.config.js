import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // The upload limit is one setting, MAX_UPLOAD_MB in the project's .env, read by the server too.
  // Only that one value is passed to the browser code; nothing else from .env is.
  define: {
    'import.meta.env.MAX_UPLOAD_MB': JSON.stringify(
      loadEnv(mode, fileURLToPath(new URL('..', import.meta.url)), '').MAX_UPLOAD_MB || '20',
    ),
  },
  plugins: [vue()], // for component inspection use the Vue DevTools browser extension
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Bundle these up front: found on first open of the editor instead, Vite would stop, bundle
  // them and reload the page, which looks like a flash (and fails a browser test waiting for it).
  optimizeDeps: {
    include: [
      'pdfjs-dist',
      'vue-konva/core',
      'konva/lib/shapes/Image',
      'konva/lib/shapes/Circle',
      'konva/lib/shapes/Rect',
    ],
  },
  server: {
    // The browser only ever talks to Vite (port 5173). Vite passes /api/... on to Express (port 3000),
    // so both look like one site to the browser and no CORS setup is needed in development.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
}))
