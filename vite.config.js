import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import seo from './scripts/seo.js'

const size = (file) => statSync(fileURLToPath(new URL(`./src/sakura-sekai/${file}`, import.meta.url))).size

export default defineConfig({
  plugins: [react(), seo()],
  // When this build was made. Sakura Sekai shows it on its title, so that a playtester knows which version is open.
  // And how big its two large files are, for the bar that shows how much has arrived.
  define: {
    __BUILT__: JSON.stringify(new Date().toISOString()),
    __SIZES__: JSON.stringify({ model: size('models/Ten-chan.vrm'), song: size('theme.mp3') }),
  },
  server: {
    port: 3000,
  },
  build: {
    rollupOptions: {
      // The original Anime Guess app is a page of its own, shown inside its tab.
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        'anime-guess': fileURLToPath(new URL('./legacy/anime-guess/index.html', import.meta.url)),
      },
    },
  },
})
