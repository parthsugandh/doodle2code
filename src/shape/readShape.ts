import type { InkPoint } from '../ink/stroke'
import { closeStroke } from './closeStroke'
import { findCorners } from './findCorners'
import { evenlySpaced, sizeOf, type Point } from './geometry'

/** What we understood from a stroke, before deciding how smooth to draw it. */
export type Shape = {
  points: Point[] // evenly spaced, without the tiny jitters
  closed: boolean
  corners: number[] // positions in `points`
  size: number
}

const MIN_SIZE = 10 // pixels; anything smaller is a tap or a slip
const POINTS_PER_SIZE = 120
const JITTER = 3 // how far, in points, the averaging mostly reaches

export function readShape(stroke: InkPoint[]): Shape | null {
  const drawn = stroke.map(([x, y]): Point => [x, y])
  const size = sizeOf(drawn)
  if (size < MIN_SIZE) return null

  const gap = size / POINTS_PER_SIZE
  const joined = closeStroke(evenlySpaced(drawn, gap, false), size)
  const points = joined.closed ? evenlySpaced(joined.points, gap, true) : joined.points
  const corners = findCorners(points, joined.closed)
  return { points: calm(points, joined.closed, corners), closed: joined.closed, corners, size }
}

/** A run of points from one corner to the next. A closed run ends where it started. */
export function sectionsOf({ points, closed, corners }: Omit<Shape, 'size'>): Point[][] {
  if (closed) {
    const starts = corners.length > 0 ? corners : [0]
    return starts.map((start, k) => {
      const end = k + 1 < starts.length ? starts[k + 1] : starts[0] + points.length
      return Array.from({ length: end - start + 1 }, (_, i) => points[(start + i) % points.length])
    })
  }
  const stops = [0, ...corners, points.length - 1]
  return stops.slice(1).map((stop, k) => points.slice(stops[k], stop + 1))
}

/** Averages each point with its neighbours, without moving corners or loose ends. */
function calm(points: Point[], closed: boolean, corners: number[]): Point[] {
  const round = closed && corners.length === 0
  if (round) return points.map((_, i) => average((k) => points[(i + k + points.length) % points.length]))

  const first = closed ? corners[0] : 0
  const result = [...points]
  let at = first
  for (const section of sectionsOf({ points, closed, corners })) {
    const last = section.length - 1
    for (let i = 1; i < last; i++) {
      result[(at + i) % points.length] = average((k) => {
        // Past an end, use a mirror image of the line. That keeps the end where it is.
        const j = i + k
        if (j < 0) return mirror(section[Math.min(-j, last)], section[0])
        if (j > last) return mirror(section[Math.max(2 * last - j, 0)], section[last])
        return section[j]
      })
    }
    at += last
  }
  return result
}

function mirror([x, y]: Point, [aroundX, aroundY]: Point): Point {
  return [2 * aroundX - x, 2 * aroundY - y]
}

/** A weighted average: near neighbours count a lot, far ones hardly at all. */
function average(neighbour: (offset: number) => Point): Point {
  let x = 0
  let y = 0
  let total = 0
  for (let k = -2 * JITTER; k <= 2 * JITTER; k++) {
    const weight = Math.exp(-(k * k) / (2 * JITTER * JITTER))
    const [nx, ny] = neighbour(k)
    x += nx * weight
    y += ny * weight
    total += weight
  }
  return [x / total, y / total]
}
