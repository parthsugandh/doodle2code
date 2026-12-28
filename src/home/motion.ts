/** The small sums behind every movement on the home site. Most take a number from 0 to 1. */

export type Point = [x: number, y: number]

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))

/** A step from `from` (at 0) to `to` (at 1). */
export const mix = (from: number, to: number, t: number) => from + (to - from) * t

/** Sets off slowly, speeds up, and arrives slowly. */
export const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)

/** Shoots a little past its end and settles back, like something with weight. */
export const overshoot = (t: number, more = 1.4) => (t <= 0 ? 0 : 1 + (more + 1) * (t - 1) ** 3 + more * (t - 1) ** 2)

/** How far a tall section has been scrolled through: 0 when it fills the screen, 1 when it is about to leave. */
export const scrolled = (top: number, height: number, screen: number) =>
  height <= screen ? 0 : clamp(-top / (height - screen))

/** Turns a drawn line into one closed, rounded shape that fills a 100 by 100 tile. */
export function tileShape(line: Point[]): string {
  const xs = line.map((p) => p[0])
  const ys = line.map((p) => p[1])
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const size = Math.max(right - left, bottom - top) || 1
  const every = Math.max(1, Math.round(line.length / 28)) // fewer points make a smoother line
  const points = line
    .filter((_, i) => i % every === 0)
    .map(([x, y]): Point => [
      round(50 + ((x - (left + right) / 2) / size) * 92),
      round(50 + ((y - (top + bottom) / 2) / size) * 92),
    ])
  const halfway = (a: Point, b: Point) => `${round((a[0] + b[0]) / 2)} ${round((a[1] + b[1]) / 2)}`
  const curves = points.map((p, i) => `Q${p[0]} ${p[1]} ${halfway(p, points[(i + 1) % points.length])}`)
  return `M${halfway(points[points.length - 1], points[0])}${curves.join('')}Z`
}

const round = (n: number) => Math.round(n * 10) / 10
