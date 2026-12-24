import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Explicit root base keeps BrowserRouter deep links (/account, /log, /settings,
  // /students/:id) aligned with Vercel's SPA rewrite to /index.html.
  base: '/',
  plugins: [react(), tailwindcss()],
})
