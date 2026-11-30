import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()], // for component inspection use the Vue DevTools browser extension
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // The browser only ever talks to Vite (port 5173). Vite passes /api/... on to Express (port 3000),
    // so both look like one site to the browser and no CORS setup is needed in development.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
