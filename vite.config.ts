import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Connect, Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { BRIGHT, COLOR, SHAPES } from './src/mosaic/shapes.ts'
import { ARRIVING, FULL, layTiles, TILE } from './src/mosaic/tiles.ts'

/** A short name, such as /parth-bakery, opens the page for shared websites. vercel.json does the same online. */
const shortNames: Connect.NextHandleFunction = (request, _, next) => {
  const [, name, rest = ''] = request.url?.match(/^\/(s|[a-z0-9-]{3,30})\/?(\?.*)?$/i) ?? []
  if (name && !existsSync(resolve(import.meta.dirname, name))) request.url = `/shared/index.html${rest}`
  next()
}
/** Any other address that does not exist gets our own page for that, as online. */
const notFound: Connect.NextHandleFunction = (request, response, next) => {
  const path = request.url?.split('?')[0] ?? '/'
  const file = resolve(import.meta.dirname, 'dist', `.${path}`)
  if (existsSync(file) || existsSync(`${file}index.html`)) return next()
  response.writeHead(404, { 'content-type': 'text/html' }).end(readFileSync(resolve(import.meta.dirname, 'dist/404.html')))
}
const likeOnline: Plugin = {
  name: 'short-names',
  configureServer: (server) => void server.middlewares.use(shortNames),
  configurePreviewServer: (server) => {
    server.middlewares.use(shortNames)
    return () => void server.middlewares.use(notFound)
  },
}

/** VTracer reads its own file from the disk when it starts. In a browser it has to get that from the website. */
const vtracer: Plugin = {
  name: 'vtracer-in-a-browser',
  transform(code, id) {
    if (!id.includes('vtracer_wasm.js')) return
    const tail = code.indexOf('const wasmPath')
    if (tail < 0) throw new Error('VTracer starts in another way now')
    const start = `let wasm
export async function start(address) {
  if (wasm) return
  const { instance } = await WebAssembly.instantiate(await (await fetch(address)).arrayBuffer(), __wbg_get_imports())
  wasm = instance.exports
  wasm.__wbindgen_start()
}
`
    return { code: code.slice(0, tail).replace(/^exports\.(\w+) = \1;$/gm, 'export { $1 }') + start, map: null }
  },
}

/**
 * Going between the home page and the drawing app, the next page lays the same tiles the last one left on the
 * screen with its very first frame, before its own code has arrived, so there is no empty moment between them.
 * Should its code never come, they go by themselves after ten seconds.
 */
const earlyTiles: Plugin = {
  name: 'early-tiles',
  transformIndexHtml(_, { path }) {
    if (!['/draw/index.html', '/index.html'].includes(path)) return
    const lay = `(${layTiles})(${[BRIGHT, COLOR.ink, Object.values(SHAPES), TILE, FULL].map((x) => JSON.stringify(x)).join(',')})`
    const script = `try{if(Date.now()-Number(sessionStorage.getItem(${JSON.stringify(ARRIVING)}))<8e3&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const c=${lay};c.dataset.early='';document.body.append(c);setTimeout(()=>c.remove(),1e4)}}catch{}`
    return [{ tag: 'script', children: script, injectTo: 'body-prepend' }]
  },
}

// https://vite.dev/config/
export default defineConfig({
  test: { css: { include: /arrive\.css/ } }, // a test reads it
  // The home site at /, the drawing app at /draw/, the account pages, the legal pages,
  // and shared/ for a website that someone shares. Its address is /s/ or a short name.
  appType: 'mpa',
  input: {
    missing: resolve(import.meta.dirname, '404.html'),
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
  plugins: [react(), likeOnline, vtracer, earlyTiles],
  worker: { format: 'es', plugins: () => [vtracer] },
  optimizeDeps: { exclude: ['@visioncortex/vtracer'] },
})
