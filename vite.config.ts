import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Connect, type Plugin } from 'vite'

/** A short name, such as /parth-bakery, opens the page for shared websites. vercel.json does the same online. */
const shortNames: Connect.NextHandleFunction = (request, _, next) => {
  const [, name, rest = ''] = request.url?.match(/^\/(s|[a-z0-9-]{3,30})\/?(\?.*)?$/i) ?? []
  if (name && !existsSync(resolve(import.meta.dirname, name))) request.url = `/shared/index.html${rest}`
  next()
}
const likeOnline: Plugin = {
  name: 'short-names',
  configureServer: (server) => void server.middlewares.use(shortNames),
  configurePreviewServer: (server) => void server.middlewares.use(shortNames),
}

// https://vite.dev/config/
export default defineConfig({
  // The home site at /, the drawing app at /draw/, the account pages, the legal pages,
  // and shared/ for a website that someone shares. Its address is /s/ or a short name.
  appType: 'mpa',
  input: {
    home: resolve(import.meta.dirname, 'index.html'),
    draw: resolve(import.meta.dirname, 'draw/index.html'),
    login: resolve(import.meta.dirname, 'login/index.html'),
    signup: resolve(import.meta.dirname, 'signup/index.html'),
    forgot: resolve(import.meta.dirname, 'forgot/index.html'),
    reset: resolve(import.meta.dirname, 'reset/index.html'),
    about: resolve(import.meta.dirname, 'about/index.html'),
    privacy: resolve(import.meta.dirname, 'privacy/index.html'),
    cookies: resolve(import.meta.dirname, 'cookies/index.html'),
    terms: resolve(import.meta.dirname, 'terms/index.html'),
    shared: resolve(import.meta.dirname, 'shared/index.html'),
  },
  plugins: [react(), likeOnline],
})
