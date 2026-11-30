import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Toutes les requêtes /api sont redirigées vers le backend Express (MVC)
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
