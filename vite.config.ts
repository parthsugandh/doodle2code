import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // The home site at /, the drawing app at /draw/, and the legal pages.
  appType: 'mpa',
  input: {
    home: resolve(import.meta.dirname, 'index.html'),
    draw: resolve(import.meta.dirname, 'draw/index.html'),
    privacy: resolve(import.meta.dirname, 'privacy/index.html'),
    cookies: resolve(import.meta.dirname, 'cookies/index.html'),
    terms: resolve(import.meta.dirname, 'terms/index.html'),
  },
  plugins: [react()],
})
