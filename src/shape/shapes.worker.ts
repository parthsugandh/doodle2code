import wasm from '@visioncortex/vtracer/pkg/vtracer_wasm_bg.wasm?url'
import { start, vectorize_rgba } from '@visioncortex/vtracer/pkg/vtracer_wasm.js'
import { layered, readTraced, split, tidy } from './pieces'
import { trace, type Pixels } from './trace'
import { moveShape, type Shape } from './vector'

export type Detail = 'simple' | 'medium' | 'fine'
export type Ask = { large: Pixels | null; small: Pixels; detail: Detail }
/** Null when it is a photo, and only a logo was asked for. */
export type Answer = { shapes: Shape[]; width: number; height: number } | null

const SEAM = 0.6 // px
const MOST = 1500 // shapes; more and an iPad cannot keep up

const EDGE = 16 // px

/** How VTracer goes about it: the smallest spot it keeps, how far two colors have to be apart, and how loose its lines are. */
const DETAILS: Record<Detail, [spot: number, apart: number, loose: number]> = {
  simple: [16, 48, 2],
  medium: [10, 28, 1.6],
  fine: [5, 16, 1.2],
}

/** VTracer rounds the corners of the picture itself too. So its edges go on for a bit, and are cut off afterwards. */
function widened({ data, width, height }: Pixels): Uint8Array {
  const from = new Uint32Array(data.buffer)
  const wide = width + 2 * EDGE
  const to = new Uint32Array(wide * (height + 2 * EDGE))
  for (let i = 0; i < to.length; i++) {
    const x = Math.max(0, Math.min(width - 1, (i % wide) - EDGE))
    const y = Math.max(0, Math.min(height - 1, Math.floor(i / wide) - EDGE))
    to[i] = from[y * width + x]
  }
  return new Uint8Array(to.buffer)
}

/** With `large`, it draws a logo or a flat picture with as few and as clean lines as it can. Else it draws anything. */
addEventListener('message', async ({ data }: MessageEvent<Ask>) => {
  const { large, small, detail } = data
  try {
    if (large) {
      const traced = trace(large)
      if (traced === 'photo') return postMessage(null)
      const shapes = layered(readTraced(traced.whole).flatMap(split)).map((shape) =>
        moveShape({ ...shape, seam: SEAM }, ([x, y]) => [x + traced.left, y + traced.top]),
      )
      return postMessage({ shapes, width: large.width, height: large.height } satisfies Answer)
    }
    await start(wasm)
    const [filterSpeckle, layerDifference, simplify] = DETAILS[detail]
    const { width, height } = small
    const [wide, tall] = [width + 2 * EDGE, height + 2 * EDGE]
    const svg = vectorize_rgba(widened(small), wide, tall, {
      preset: 'photo',
      pathPrecision: 1,
      filterSpeckle,
      layerDifference,
      simplify,
    })
    const shapes = readTraced(svg).map((shape) => moveShape(shape, ([x, y]) => [x - EDGE, y - EDGE]))
    postMessage({ shapes: tidy(shapes, width, height, MOST), width, height } satisfies Answer)
  } catch (error) {
    console.error(error)
    postMessage({ shapes: [], width: 0, height: 0 } satisfies Answer)
  }
})
