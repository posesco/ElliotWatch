/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['assets/elliot.svg', 'assets/papa.svg', 'assets/favicon.svg', 'schedule.json'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,webp,json}'],
      },
      manifest: {
        name: 'Base de La Alianza: Elliot y Papá',
        short_name: 'AlianzaReloj',
        description:
          'Consola interactiva de La Alianza para conectar a Elliot (Speakerman en Colombia) y Papá (TV Man en España).',
        theme_color: '#0b0e17',
        background_color: '#0b0e17',
        display: 'standalone',
        orientation: 'any',
        start_url: './index.html',
        icons: [
          {
            src: 'assets/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['src/__tests__/**/*.test.ts'],
  },
});
