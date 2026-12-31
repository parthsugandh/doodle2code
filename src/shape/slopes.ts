import type { Point } from './geometry'
import type { Pixels } from './trace'

export type Color = [r: number, g: number, b: number]
/** A color that goes over into another one, in a straight line. `gain` is how much closer to the photo it is than one color. */
export type Slope = { from: Point; to: Point; colors: [Color, Color]; gain: number }

const SMALL = 30 // px; on fewer nobody sees a slope
const FLAT = 5 // from 0 to 255; less of a difference and one color will do
const BEND = 6 // straight parts for one curve
const SIZES: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, Z: 0 }

/** The outlines of a path with only the marks VTracer uses, as straight lines. A small letter counts from where it is. */
export function outlinesIn(path: string): Point[][] {
  const lines: Point[][] = []
  let line: Point[] = []
  let [x, y] = [0, 0]
  for (const [, letter, rest] of path.matchAll(/([MLHVCZ])([^MLHVCZ]*)/gi)) {
    const mark = letter.toUpperCase()
    const size = SIZES[mark]
    if (size === 0) {
      if (line.length > 0) [x, y] = line[0]
      continue
    }
    const numbers = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number)
    if (mark === 'M') lines.push((line = []))
    for (let i = 0; i + size <= numbers.length; i += size) {
      const from: Point = [x, y]
      const [dx, dy] = letter === mark ? [0, 0] : from
      if (mark === 'H') x = dx + numbers[i]
      else if (mark === 'V') y = dy + numbers[i]
      else [x, y] = [dx + numbers[i + size - 2], dy + numbers[i + size - 1]]
      if (mark === 'C') {
        const [ax, ay, bx, by] = [dx + numbers[i], dy + numbers[i + 1], dx + numbers[i + 2], dy + numbers[i + 3]]
        for (let step = 1; step < BEND; step++) {
          const t = step / BEND
          const [a, b, c, d] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3]
          line.push([a * from[0] + b * ax + c * bx + d * x, a * from[1] + b * ay + c * by + d * y])
        }
      }
      line.push([x, y])
    }
  }
  return lines
}

/** Goes over every pixel within these outlines, a row at a time. */
export function eachPixel(lines: Point[][], width: number, height: number, tell: (x: number, y: number) => void) {
  const rows = new Map<number, number[]>()
  for (const line of lines) {
    line.forEach(([ax, ay], i) => {
      const [bx, by] = line[(i + 1) % line.length]
      if (ay === by) return
      const last = Math.min(height - 1, Math.ceil(Math.max(ay, by) - 0.5) - 1)
      for (let y = Math.max(0, Math.ceil(Math.min(ay, by) - 0.5)); y <= last; y++) {
        const x = ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax)
        const row = rows.get(y)
        if (row) row.push(x)
        else rows.set(y, [x])
      }
    })
  }
  for (const [y, across] of rows) {
    across.sort((a, b) => a - b)
    for (let i = 0; i + 1 < across.length; i += 2) {
      const last = Math.min(width - 1, Math.ceil(across[i + 1] - 0.5) - 1)
      for (let x = Math.max(0, Math.ceil(across[i] - 0.5)); x <= last; x++) tell(x, y)
    }
  }
}

/** How the color of a photo changes within these outlines. Null when it hardly does. `edge` is what lies around the photo, and pixels of the color `nothing` do not count. */
export function slopeIn(path: string, { data, width, height }: Pixels, edge: number, nothing: Color | null = null): Slope | null {
  const lines = outlinesIn(path)
  const spots: number[] = []
  eachPixel(lines, width + 2 * edge, height + 2 * edge, (x, y) => {
    if (x < edge || y < edge || x >= width + edge || y >= height + edge) return
    const at = ((y - edge) * width + x - edge) * 4
    if (nothing && data[at] === nothing[0] && data[at + 1] === nothing[1] && data[at + 2] === nothing[2]) return
    spots.push(x - edge, y - edge)
  })
  const count = spots.length / 2
  if (count < SMALL) return null

  const mean = [0, 0, 0]
  let [mx, my] = [0, 0]
  for (let i = 0; i < spots.length; i += 2) {
    const at = (spots[i + 1] * width + spots[i]) * 4
    mx += spots[i] / count
    my += spots[i + 1] / count
    for (let c = 0; c < 3; c++) mean[c] += data[at + c] / count
  }
  let [xx, xy, yy] = [0, 0, 0]
  const along = [[0, 0], [0, 0], [0, 0]] // how much every color goes along with x and y
  for (let i = 0; i < spots.length; i += 2) {
    const at = (spots[i + 1] * width + spots[i]) * 4
    const [dx, dy] = [spots[i] - mx, spots[i + 1] - my]
    xx += dx * dx
    xy += dx * dy
    yy += dy * dy
    for (let c = 0; c < 3; c++) {
      const away = data[at + c] - mean[c]
      along[c][0] += dx * away
      along[c][1] += dy * away
    }
  }
  const room = xx * yy - xy * xy
  if (room < 1e-6) return null
  const steep = along.map(([a, b]) => [(a * yy - b * xy) / room, (b * xx - a * xy) / room])

  // Colors can each go their own way, but a slope has one: the one that fits them all best.
  const [a, b, d] = steep.reduce(([a, b, d], [gx, gy]) => [a + gx * gx, b + gx * gy, d + gy * gy], [0, 0, 0])
  const angle = Math.atan2(2 * b, a - d) / 2
  const way = [Math.cos(angle), Math.sin(angle)]
  let [least, most, spread] = [Infinity, -Infinity, 0]
  for (let i = 0; i < spots.length; i += 2) {
    const far = (spots[i] - mx) * way[0] + (spots[i + 1] - my) * way[1]
    least = Math.min(least, far)
    most = Math.max(most, far)
    spread += far * far
  }
  const rise = along.map(([ax, ay]) => (ax * way[0] + ay * way[1]) / spread)
  if (Math.max(...rise.map((one) => Math.abs(one) * (most - least))) < FLAT) return null
  const colorAt = (far: number) => mean.map((one, c) => Math.max(0, Math.min(255, one + rise[c] * far))) as Color
  const spotAt = (far: number): Point => [mx + 0.5 + edge + way[0] * far, my + 0.5 + edge + way[1] * far]
  return { from: spotAt(least), to: spotAt(most), colors: [colorAt(least), colorAt(most)], gain: spread * rise.reduce((sum, one) => sum + one * one, 0) }
}
