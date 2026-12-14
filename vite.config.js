import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import seo from './scripts/seo.js'

export default defineConfig({
  plugins: [react(), seo()],
  server: {
    port: 3000,
  },
})
