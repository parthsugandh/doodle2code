export type Point = [x: number, y: number]

export function distance(a: Point, b: Point) {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

/** The length of the diagonal of the box around the points. */
export function sizeOf(points: Point[]) {
  if (points.length === 0) return 0
  const { left, top, right, bottom } = boundsOf(points)
  return Math.hypot(right - left, bottom - top)
}

/** Works for ink points too: anything that starts with an x and a y. */
export function boundsOf(points: [x: number, y: number, ...rest: number[]][]) {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const [x, y] of points) {
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = Math.max(bottom, y)
  }
  return { left, top, right, bottom }
}

/** The area inside a closed outline (the "shoelace" formula). */
export function areaOf(points: Point[]) {
  let sum = 0
  points.forEach(([x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length]
    sum += x1 * y2 - x2 * y1
  })
  return Math.abs(sum) / 2
}

/**
 * Walks along the line and puts a point every `gap`, or as near as fits evenly.
 * Slow drawing gives crowded points and fast drawing gives sparse ones; this makes
 * both the same. A closed line also gets points between its end and its start.
 */
export function evenlySpaced(points: Point[], gap: number, closed: boolean): Point[] {
  const route = closed ? [...points, points[0]] : points
  let total = 0
  for (let i = 1; i < route.length; i++) total += distance(route[i - 1], route[i])
  const count = Math.max(1, Math.round(total / gap))
  const step = total / count

  const result: Point[] = [route[0]]
  let walked = 0
  let next = step
  for (let i = 1; i < route.length && result.length < count; i++) {
    const from = route[i - 1]
    const to = route[i]
    const length = distance(from, to)
    while (length > 0 && next <= walked + length && result.length < count) {
      const t = (next - walked) / length
      result.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t])
      next += step
    }
    walked += length
  }
  // A closed line is back at its start here, and that point is already in.
  if (!closed) result.push(route[route.length - 1])
  return result
}

export function toText([x, y]: Point) {
  return `${x.toFixed(2)},${y.toFixed(2)}`
}
