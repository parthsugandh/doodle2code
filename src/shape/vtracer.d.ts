/** VTracer is made for Node. vite.config.ts makes it start in a browser instead, with the address of its file. */
declare module '@visioncortex/vtracer/pkg/vtracer_wasm.js' {
  export function start(address: string): Promise<void>
  export function vectorize_rgba(pixels: Uint8Array, width: number, height: number, options: import('@visioncortex/vtracer').Options): string
}
