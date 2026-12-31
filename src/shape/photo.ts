import type { Pixels } from './trace'

export const EDGE = 16 // px

const STEP = 4 // from 0 to 255; colors this close count as one, which saves a third of the file
const CLEAR = 128 // from 0 to 255: less than this and you see through it
const NEAR = 40 // from 0 to 255; a piece this close to the color that stands for nothing is nothing
const NOTHING = ['#ff00ff', '#00ff00', '#00ffff', '#ffff00', '#ff0000', '#0000ff']

type Color = [r: number, g: number, b: number]
const colorOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Color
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
 * What VTracer made of a photo, as a small file that is quick to draw. All pieces of one color are together,
 * but not in one path, because Safari takes seconds for a path that goes all over the picture.
 */
export function packed(svg: string, width: number, height: number, nothing: string | null): string {
  const pieces = new Map<string, string[]>()
  for (const [, line, hex] of svg.matchAll(/<path d="([^"]+)" fill="(#\w{6})"/g)) {
    const color = colorOf(hex)
    if (nothing && apart(color, colorOf(nothing)) < NEAR) continue
    const near = `#${color.map((part) => Math.min(255, Math.round(part / STEP) * STEP).toString(16).padStart(2, '0')).join('')}`
    const known = pieces.get(near)
    if (known) known.push(line)
    else pieces.set(near, [line])
  }
  if (pieces.size === 0) return ''
  const colors = Array.from(pieces, ([color, lines]) => `<g fill="${color}">${lines.map((line) => `<path d="${line}"/>`).join('')}</g>`)
  const room = `x="${EDGE}" y="${EDGE}" width="${width}" height="${height}"`
  const back = nothing ? '' : `<rect ${room} fill="${[...pieces].reduce((most, one) => (one[1].length > most[1].length ? one : most))[0]}"/>`
  // Smooth edges let a bit of what is behind them through, and you would see lines between the pieces.
  // So the same pieces are behind them, with hard edges.
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${EDGE} ${EDGE} ${width} ${height}" width="${width}" height="${height}">` +
    `<defs><g id="photo">${colors.join('')}</g></defs>${back}` +
    `<use href="#photo" shape-rendering="crispEdges"/><use href="#photo"/></svg>`
  )
}
