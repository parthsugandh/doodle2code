import wasm from '@visioncortex/vtracer/pkg/vtracer_wasm_bg.wasm?url'
import { start, vectorize_rgba } from '@visioncortex/vtracer/pkg/vtracer_wasm.js'
import { EDGE, fillClear, packed, widened } from './photo'
import type { Pixels } from './trace'

// How many edges count, and the smallest piece in px. Leaves and other specks go first, because fewer edges make a face patchy.
const STEPS = [[400, 3], [400, 5], [400, 8], [370, 8]]
const HEAVY = 2_800_000 // bytes; nobody wants to wait for a logo

/** Draws a photo as thousands of small pieces. It is only looked at, so there may be more than Reshape can handle. */
addEventListener('message', async ({ data: photo }: MessageEvent<Pixels>) => {
  try {
    await start(wasm)
    const { width, height } = photo
    const nothing = fillClear(photo)
    const pixels = widened(photo)
    let svg = ''
    for (const [watershedDetail, filterSpeckle] of STEPS) {
      svg = vectorize_rgba(pixels, width + 2 * EDGE, height + 2 * EDGE, {
        preset: 'photo',
        // Finds the edges in the photo first. Joining colors that are alike would lose eyes and stitches.
        clustering: 'watershed',
        hierarchical: 'cutout',
        watershedDetail,
        filterSpeckle,
        simplify: 1.2,
        pathPrecision: 0,
      })
      if (svg.length < HEAVY) break
    }
    postMessage(packed(svg, photo, nothing) || null)
  } catch (error) {
    console.error(error)
    postMessage(null)
  }
})
