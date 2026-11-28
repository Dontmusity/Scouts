import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // prompt, no autoUpdate: recargar sola a mitad de un partido borraría lo capturado
      registerType: 'prompt',
      manifest: {
        name: 'Tamán Keet Scouting — FRC/FTC',
        short_name: 'TK Scouting',
        description: 'Scouting offline-first para FRC y FTC',
        theme_color: '#0b379b',
        background_color: '#0b379b',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // webp/png: logos, mascota y fondo de la marca tienen que verse también sin internet
        globPatterns: ['**/*.{js,css,html,svg,ico,woff2,webp,png}'],
      },
    }),
  ],
})
