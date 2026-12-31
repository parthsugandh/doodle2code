import wasm from '@visioncortex/vtracer/pkg/vtracer_wasm_bg.wasm?url'
import { start, vectorize_rgba } from '@visioncortex/vtracer/pkg/vtracer_wasm.js'
import { EDGE, fillClear, packed, widened } from './photo'
import type { Pixels } from './trace'

const DETAILS = [400, 370, 340] // each step makes about half as many pieces
const HEAVY = 2_400_000 // bytes; nobody wants to wait for a logo

/** Draws a photo as thousands of small flat pieces. It is only looked at, so there may be more than Reshape can handle. */
addEventListener('message', async ({ data: photo }: MessageEvent<Pixels>) => {
  try {
    await start(wasm)
    const { width, height } = photo
    const nothing = fillClear(photo)
    const pixels = widened(photo)
    let drawn = ''
    for (const watershedDetail of DETAILS) {
      const svg = vectorize_rgba(pixels, width + 2 * EDGE, height + 2 * EDGE, {
        preset: 'photo',
        // Finds the edges in the photo first. Joining colors that are alike would lose eyes and stitches.
        clustering: 'watershed',
        hierarchical: 'cutout',
        watershedDetail,
        filterSpeckle: 3,
        simplify: 1.2,
        pathPrecision: 0,
      })
      drawn = packed(svg, width, height, nothing)
      if (drawn.length < HEAVY) break
    }
    postMessage(drawn || null)
  } catch (error) {
    console.error(error)
    postMessage(null)
  }
})
