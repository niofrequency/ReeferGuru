import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    // Generates the service worker (sw.js), the web manifest and registers both.
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Reefer Guru',
        short_name: 'ReeferGuru',
        description: 'The ultimate AI assistant for refrigerated container technicians. Expert knowledge on Carrier Transicold units.',
        theme_color: '#0055A4',
        background_color: '#1a202c',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,PNG,jpg,JPG,svg,json,webmanifest}'],
        // Never serve chat API responses from the cache.
        navigateFallbackDenylist: [/^\/api\//]
      }
    })
  ]
});
