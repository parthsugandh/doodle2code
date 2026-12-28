import { areaOf, distance, type Point } from './geometry'

// All of these are shares of the shape's size, or of its length.
const TOUCHING = 0.04 // ends this close count as meeting
const NEARLY_MEETING = 0.15 // ends this close get joined with a straight line
const END_SHARE = 0.15 // how much of each end may be trimmed off
const MIN_AREA = 0.04 // flatter than this is a line drawn there and back, not a shape

/**
 * Closes a shape whose ends nearly meet. People often draw a little past where they
 * started, so it also trims whatever sticks out. Expects evenly spaced points.
 */
export function closeStroke(points: Point[], size: number): { points: Point[]; closed: boolean } {
  const open = { points, closed: false }
  const reach = Math.floor(points.length * END_SHARE)
  if (points.length < 12 || areaOf(points) < MIN_AREA * size * size) return open

  // Find where the start and the end of the stroke come closest to each other.
  let best = { gap: Infinity, first: 0, last: points.length - 1 }
  for (let first = 0; first <= reach; first++) {
    for (let last = points.length - 1; last >= points.length - 1 - reach; last--) {
      const gap = distance(points[first], points[last])
      if (gap < best.gap) best = { gap, first, last }
    }
  }

  if (best.gap <= TOUCHING * size) {
    return { points: meet(points.slice(best.first, best.last + 1)), closed: true }
  }
  if (distance(points[0], points[points.length - 1]) <= NEARLY_MEETING * size) {
    return { points, closed: true }
  }
  return open
}

/** Bends the last part of the line so that it ends exactly where it starts. */
function meet(points: Point[]): Point[] {
  const start = points[0]
  const end = points[points.length - 1]
  const bend = Math.max(1, Math.floor(points.length * 0.15))
  const from = points.length - 1 - bend
  const met = points.map(([x, y], i): Point => {
    const share = i <= from ? 0 : (i - from) / bend
    return [x + (start[0] - end[0]) * share, y + (start[1] - end[1]) * share]
  })
  return met.slice(0, -1) // the last point is now the same as the first
}
