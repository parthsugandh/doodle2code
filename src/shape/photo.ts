import { slopeIn, type Color } from './slopes'
import type { Pixels } from './trace'

export const EDGE = 16 // px

const STEP = 4 // from 0 to 255; colors this close count as one, which saves a third of the file
const CLEAR = 128 // from 0 to 255: less than this and you see through it
const SLOPES = 2000 // pieces at most whose color changes, or the file gets too large
const NEAR = 40 // from 0 to 255; a piece this close to the color that stands for nothing is nothing
const NOTHING = ['#ff00ff', '#00ff00', '#00ffff', '#ffff00', '#ff0000', '#0000ff']

const colorOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Color
const hexOf = (color: Color) => `#${color.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`
const apart = (a: Color, b: Color) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** VTracer rounds the corners of the picture itself too. So its edges go on for a bit, and are cut off afterwards. */
export function widened({ data, width, height }: Pixels): Uint8Array {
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

/**
 * VTracer cuts a photo into pieces without looking at what you see through. So that gets a color
 * that is nowhere else on the photo, and `packed` leaves those pieces out. Null when there is none.
 */
export function fillClear({ data }: Pixels): string | null {
  const free = NOTHING.map((hex) => ({ hex, color: colorOf(hex), away: Infinity }))
  let clear = false
  for (let at = 0; at < data.length; at += 4) {
    if (data[at + 3] < CLEAR) clear = true
    // Every few pixels is enough to know which colors there are.
    else if (at % 28 === 0) for (const one of free) one.away = Math.min(one.away, apart(one.color, [data[at], data[at + 1], data[at + 2]]))
  }
  if (!clear) return null
  const { hex, color } = free.reduce((best, one) => (one.away > best.away ? one : best))
  for (let at = 0; at < data.length; at += 4) {
    if (data[at + 3] < CLEAR) data.set(color, at)
    data[at + 3] = 255
  }
  return hex
}

/**
 * What VTracer made of a photo, as a small file that is quick to draw. Pieces of one color are together, but
 * not in one path, because Safari takes seconds for a path that goes all over the picture. On larger pieces the
 * color goes over into another one like it does on the photo, or a face would be full of patches.
 */
export function packed(svg: string, photo: Pixels, nothing: string | null): string {
  const { width, height } = photo
  const clear = nothing ? colorOf(nothing) : null
  const seen = Array.from(svg.matchAll(/<path d="([^"]+)" fill="(#\w{6})"/g), ([, line, hex]) => ({ line, color: colorOf(hex) }))
  const pieces = seen
    .filter(({ color }) => !clear || apart(color, clear) >= NEAR)
    .map((piece) => ({ ...piece, slope: slopeIn(piece.line, photo, EDGE, clear) }))
  const gains = pieces.flatMap(({ slope }) => (slope ? [slope.gain] : [])).sort((a, b) => b - a)
  const least = gains[SLOPES - 1] ?? 0
  const flat = new Map<string, string[]>()
  const slopes: string[] = []
  const sloping: string[] = []
  for (const { line, color, slope } of pieces) {
    if (slope && slope.gain >= least) {
      const id = `s${slopes.length.toString(36)}`
      const [x1, y1, x2, y2] = [...slope.from, ...slope.to].map((one) => Math.round(one))
      const [from, to] = slope.colors.map(hexOf)
      slopes.push(
        `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` +
          `<stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`,
      )
      sloping.push(`<path fill="url(#${id})" d="${line}"/>`)
      continue
    }
    const near = hexOf(color.map((part) => Math.min(255, Math.round(part / STEP) * STEP)) as Color)
    const known = flat.get(near)
    if (known) known.push(line)
    else flat.set(near, [line])
  }
  if (flat.size + sloping.length === 0) return ''
  const colors = Array.from(flat, ([color, lines]) => `<g fill="${color}">${lines.map((line) => `<path d="${line}"/>`).join('')}</g>`)
  const room = `x="${EDGE}" y="${EDGE}" width="${width}" height="${height}"`
  const back = nothing ? '' : `<rect ${room} fill="#808080"/>`
  // Smooth edges let a bit of what is behind them through, and you would see lines between the pieces.
  // So the same pieces are behind them, with hard edges.
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${EDGE} ${EDGE} ${width} ${height}" width="${width}" height="${height}">` +
    `<defs>${slopes.join('')}<g id="photo">${sloping.join('')}${colors.join('')}</g></defs>${back}` +
    `<use href="#photo" shape-rendering="crispEdges"/><use href="#photo"/></svg>`
  )
}
