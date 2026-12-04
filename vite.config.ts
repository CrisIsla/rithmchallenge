import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative paths, so the built site works from any folder of any host.
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      // Precache everything: after the first visit the game runs offline.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'] },
      manifest: {
        name: 'Rithm Challenge',
        short_name: 'Rithm',
        description: 'Read a random rhythm and tap it in time with the metronome.',
        lang: 'en',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#f6f1e7',
        theme_color: '#f6f1e7',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
