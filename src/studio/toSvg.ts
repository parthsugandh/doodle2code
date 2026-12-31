import type { Pixels, Traced } from '../shape/trace'

const LARGEST = 1400 // px; more only makes it slower
const SMALLER = 800 // px, for a device that needs too long
const PATIENCE = 14_000 // ms
const BLOWN = 4 // a small picture is made this much larger at most
const LOOK = 320 // px, to find where on the picture the logo is
const OTHER = 40 // from 0 to 255; how different something is from what lies around it
const ROOM = 0.04 // left around the logo, as a share of its size

/**
 * Draws a picture of a logo again as shapes, so that it stays sharp at any size. Fails if it is not a picture.
 * A photo has far too many colors for that. It is only drawn when you ask for it `anyway`, with thousands of small pieces.
 */
export async function toSvg(from: Blob, anyway = false): Promise<Traced | 'photo'> {
  const address = URL.createObjectURL(from)
  try {
    const image = new Image()
    image.src = address
    await image.decode()
    const [width, height] = [image.naturalWidth || 600, image.naturalHeight || 600]
    const cut = whereIsIt(image, width, height)
    const pixels = (largest: number): Pixels => {
      const blown = Math.min(BLOWN, largest / Math.max(cut.width, cut.height))
      const [across, down] = [cut.width, cut.height].map((side) => Math.max(1, Math.round(side * blown)))
      return { data: pixelsOf(image, cut, across, down).data, width: across, height: down, blown }
    }
    if (!anyway) return await done<Traced | 'photo'>(tracer(), pixels(LARGEST))
    const whole = await done<string>(photographer(), pixels(LARGEST), PATIENCE).catch(() => done<string>(photographer(), pixels(SMALLER)))
    return { whole, left: 0, top: 0, cut: null, paper: false }
  } finally {
    URL.revokeObjectURL(address)
  }
}

type Part = { left: number; top: number; width: number; height: number }

function pixelsOf(image: HTMLImageElement, { left, top, width, height }: Part, across: number, down: number) {
  const canvas = Object.assign(document.createElement('canvas'), { width: across, height: down })
  const pen = canvas.getContext('2d')!
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(image, left, top, width, height, 0, 0, across, down)
  return pen.getImageData(0, 0, across, down)
}

/** A logo in the middle of a large photo gets all the detail that is there, instead of the empty paper around it. */
function whereIsIt(image: HTMLImageElement, width: number, height: number): Part {
  const whole = { left: 0, top: 0, width, height }
  const scale = Math.min(1, LOOK / Math.max(width, height))
  const [w, h] = [width, height].map((side) => Math.max(1, Math.round(side * scale)))
  return around(pixelsOf(image, whole, w, h).data, w, h, scale, whole)
}

export function around(data: Uint8ClampedArray, w: number, h: number, scale: number, whole: Part): Part {
  const [r, g, b, a] = data // the color in a corner
  let [left, top, right, bottom] = [w, h, -1, -1]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const at = (y * w + x) * 4
      const alike = a < 12 ? data[at + 3] < 12 : Math.hypot(data[at] - r, data[at + 1] - g, data[at + 2] - b) < OTHER && data[at + 3] > 200
      if (alike) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  if (right < 0) return whole
  const room = Math.max(right - left, bottom - top) * ROOM + 3
  const from = [Math.max(0, (left - room) / scale), Math.max(0, (top - room) / scale)]
  return {
    left: from[0],
    top: from[1],
    width: Math.min(whole.width, (right + 1 + room) / scale) - from[0],
    height: Math.min(whole.height, (bottom + 1 + room) / scale) - from[1],
  }
}

const tracer = () => new Worker(new URL('../shape/trace.worker.ts', import.meta.url), { type: 'module' })
const photographer = () => new Worker(new URL('../shape/photo.worker.ts', import.meta.url), { type: 'module' })

/** What a worker makes of these pixels. */
function done<Made>(worker: Worker, pixels: Pixels, patience = Infinity): Promise<Made> {
  let timer = 0
  return new Promise<Made>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<Made | null>) => (data ? resolve(data) : reject(new Error('There is nothing on this picture')))
    worker.onerror = () => reject(new Error('Could not trace this picture'))
    if (patience < Infinity) timer = window.setTimeout(() => reject(new Error('This takes too long')), patience)
    worker.postMessage(pixels, [pixels.data.buffer])
  }).finally(() => {
    clearTimeout(timer)
    worker.terminate()
  })
}
