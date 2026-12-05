/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Dark `bg` token (tailwind.config.ts).
const BG_DARK = '#0B0F14';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      manifest: {
        name: 'Physique Coach',
        short_name: 'Physique Coach',
        start_url: '/today',
        display: 'standalone',
        theme_color: BG_DARK,
        background_color: BG_DARK,
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // Lazy Sakuga VFX chunks (the toggle is ~357 kB gzip): only Anime-mode users should download them.
        // Lazy ZXing scanner chunk: only people who tap "Scan barcode" download it.
        // MediaPipe WASM + pose model (T-62a) are large and only fetched when form check opens.
        globIgnores: [
          '**/assets/{button,toggle,tabs,toast,progress}-*.js',
          '**/assets/zxing-*.js',
          'mediapipe/**',
          '**/assets/mediapipe-*.js',
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Gives the lazy barcode decoder / pose runtime a stable chunk name (excluded from the SW precache above).
        manualChunks: (id) =>
          id.includes('node_modules/@zxing/')
            ? 'zxing'
            : id.includes('node_modules/@mediapipe/')
              ? 'mediapipe'
              : undefined,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test-setup.ts',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
  },
});
