import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// Content-Security-Policy ajoutée au build de production (anti-XSS) :
// seuls les scripts servis par l'application elle-même peuvent s'exécuter.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'", // styles injectés par la bibliothèque de notifications
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const cspPlugin = {
  name: 'csp-meta',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), cspPlugin],
  preview: {
    proxy: { '/api': process.env.API_PROXY ?? 'http://localhost:3000' },
  },
  server: {
    port: 5173,
    // Toutes les requêtes /api sont redirigées vers le backend Express (MVC)
    proxy: {
      '/api': process.env.API_PROXY ?? 'http://localhost:3000',
    },
  },
})
