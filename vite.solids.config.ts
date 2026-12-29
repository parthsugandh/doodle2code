import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// The 3D engine that goes into the ZIP of a website with 3D shapes. One file that works on its own,
// also when someone opens index.html straight from a folder.
export default defineConfig({
  publicDir: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: 'dist/export',
    emptyOutDir: true,
    lib: { entry: resolve(import.meta.dirname, 'src/code/solids.ts'), formats: ['iife'], name: 'solids', fileName: () => '3d.js' },
  },
})
