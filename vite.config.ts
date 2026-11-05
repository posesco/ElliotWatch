/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['assets/elliot.svg', 'assets/papa.svg', 'assets/favicon.svg', 'schedule.json'],
      manifest: {
        name: '🚀 Aventuras espaciales de Elliot',
        short_name: 'ElliotWatch',
        description: 'Reloj espacial interactivo para conectar los mundos de Elliot y su Papá.',
        theme_color: '#00d2ff',
        background_color: '#0f0c29',
        display: 'standalone',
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
