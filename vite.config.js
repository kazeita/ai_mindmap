import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import seo from './scripts/seo.js'

export default defineConfig({
  plugins: [react(), seo()],
  // When this build was made. Sakura Sekai shows it on its title, so that a playtester knows which version is open.
  define: { __BUILT__: JSON.stringify(new Date().toISOString()) },
  // The camera filter is a page of its own, without the site's tabs or analytics.
  build: { rollupOptions: { input: { main: 'index.html', 'camera-filter': 'camera-filter.html' } } },
  server: {
    port: 3000,
  },
})
