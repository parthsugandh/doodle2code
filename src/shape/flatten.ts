import type { InkPoint } from '../ink/stroke'
import type { Point } from './geometry'

const STEPS = 16 // points per curve

/** Turns the text of a path (M, L, C and Z only) back into points along the line. */
function flattenPath(path: string): Point[] {
  const points: Point[] = []
  for (const [, command, text] of path.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
    const n = (text.match(/-?[\d.]+/g) ?? []).map(Number)
    if (command === 'Z') {
      points.push(points[0])
    } else if (command === 'C') {
      const [x0, y0] = points[points.length - 1]
      for (let i = 1; i <= STEPS; i++) {
        const t = i / STEPS
        const u = 1 - t
        const mix = (a: number, b: number, c: number, d: number) =>
          u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d
        points.push([mix(x0, n[0], n[2], n[4]), mix(y0, n[1], n[3], n[5])])
      }
    } else {
      points.push([n[0], n[1]])
    }
  }
  return points
}

/** Points close together along a path, for erasing and for finding a shape by touch. */
export function pointsAlong(path: string): InkPoint[] {
  const corners = flattenPath(path)
  const points: InkPoint[] = []
  const round = (n: number) => Math.round(n * 100) / 100 // saved with the website, so as short as they can be
  corners.forEach(([x, y], i) => {
    const [fromX, fromY] = corners[Math.max(0, i - 1)]
    const steps = Math.max(1, Math.ceil(Math.hypot(x - fromX, y - fromY) / 8))
    for (let k = i === 0 ? steps : 1; k <= steps; k++) {
      points.push([round(fromX + ((x - fromX) * k) / steps), round(fromY + ((y - fromY) * k) / steps), 0.5])
    }
  })
  return points
}
