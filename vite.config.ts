import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ command, isPreview }) => {
  // GitHub Pages serves the project site under /corgi-kaboom/; keep the
  // dev server at the root so localhost URLs stay simple.
  const base =
    command === 'build' || isPreview ? '/corgi-kaboom/' : '/'

  return {
    base,
    test: {
      environment: 'jsdom',
      setupFiles: './src/test-setup.ts',
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          name: 'Corgi Kaboom!',
          short_name: 'CorgiKaboom',
          description: 'An Exploding Kittens-style card game starring corgis.',
          theme_color: '#2a1a12',
          background_color: '#2a1a12',
          display: 'standalone',
          start_url: base,
          scope: base,
          icons: [
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'maskable-icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
      }),
    ],
  }
})