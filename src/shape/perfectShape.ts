import { distance, toText, type Point } from './geometry'
import type { Shape } from './readShape'

export type PerfectShape = {
  name: 'line' | 'circle' | 'oval' | 'square' | 'rectangle' | 'triangle'
  path: string
}

type Candidate = PerfectShape & { error: number }

// Shares of the shape's size, unless noted.
const MAX_ERROR = 0.035 // on average, the drawn line may be this far from the exact shape
const EQUAL_SIDES = 0.12 // sides that differ by less than this are made equal
const STRAIGHTEN = (7 * Math.PI) / 180 // a tilt smaller than this was probably not meant

/** The exact shape closest to what was drawn, or null if none is close enough. */
export function perfectShape(shape: Shape): PerfectShape | null {
  const candidates = shape.closed
    ? [fitOval(shape), fitRectangle(shape), fitTriangle(shape)]
    : [fitLine(shape)]
  const best = candidates
    .filter((c) => c !== null)
    .sort((a, b) => a.error - b.error)[0]
  if (!best || best.error > MAX_ERROR * shape.size) return null
  return { name: best.name, path: best.path }
}

function fitLine({ points }: Shape): Candidate {
  const start = points[0]
  const end = points[points.length - 1]
  const angle = Math.atan2(end[1] - start[1], end[0] - start[0])
  const middle: Point = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2]
  const straight = straighten(angle)
  const half = distance(start, end) / 2
  const at = (along: number) => fromFrame([along, 0], middle, straight)
  return {
    name: 'line',
    path: `M${toText(at(-half))} L${toText(at(half))}`,
    error: typical(points.map((p) => toFrame(p, middle, angle)[1])),
  }
}

function fitOval({ points }: Shape): Candidate {
  return bestTilt((angle) => {
    const box = boxAround(points, angle)
    let rx = box.width / 2
    let ry = box.height / 2
    const isCircle = Math.abs(rx - ry) < EQUAL_SIDES * Math.max(rx, ry)
    if (isCircle) rx = ry = (rx + ry) / 2
    const errors = points.map((p) => {
      const [x, y] = toFrame(p, box.center, angle)
      // 1 on the oval, less inside it, more outside.
      const reach = Math.hypot(x / rx, y / ry) || 1e-6
      return Math.hypot(x, y) * (1 - 1 / reach)
    })
    const from = fromFrame([-rx, 0], box.center, angle)
    const to = fromFrame([rx, 0], box.center, angle)
    const arc = `A${rx.toFixed(2)},${ry.toFixed(2)} ${((angle * 180) / Math.PI).toFixed(2)} 0 1`
    return {
      name: isCircle ? 'circle' : 'oval',
      path: `M${toText(from)} ${arc} ${toText(to)} ${arc} ${toText(from)} Z`,
      error: typical(errors),
    }
  })
}

function fitRectangle({ points }: Shape): Candidate {
  return bestTilt((angle) => {
    // Hand-drawn sides bulge, so the box around them is a little too big. Let each side
    // settle on the average of the points nearest to it.
    const box = boxAround(points, angle)
    const inFrame = points.map((p) => toFrame(p, box.center, angle))
    const sides = [-box.width / 2, box.width / 2, -box.height / 2, box.height / 2]
    const settled = sides.map((side, s) => {
      const across = inFrame
        .filter((p) => nearestSide(p, sides).side === s)
        .map((p) => p[s < 2 ? 0 : 1])
      return across.length > 0 ? across.reduce((a, b) => a + b, 0) / across.length : side
    })
    const middle: Point = [(settled[0] + settled[1]) / 2, (settled[2] + settled[3]) / 2]
    let w = (settled[1] - settled[0]) / 2
    let h = (settled[3] - settled[2]) / 2
    const isSquare = Math.abs(w - h) < EQUAL_SIDES * Math.max(w, h)
    if (isSquare) w = h = (w + h) / 2

    const exact = [middle[0] - w, middle[0] + w, middle[1] - h, middle[1] + h]
    const corners: Point[] = [
      [exact[0], exact[2]],
      [exact[1], exact[2]],
      [exact[1], exact[3]],
      [exact[0], exact[3]],
    ]
    return {
      name: isSquare ? 'square' : 'rectangle',
      path: polygon(corners.map((c) => fromFrame(c, box.center, angle))),
      error: typical(inFrame.map((p) => nearestSide(p, exact).away)),
    }
  })
}

function fitTriangle({ points, corners }: Shape): Candidate | null {
  if (corners.length !== 3) return null
  const tips = corners.map((i): Point => [...points[i]])

  // Level a side that is nearly level, or stand up one that is nearly upright.
  for (const axis of [1, 0] as const) {
    for (let i = 0; i < 3; i++) {
      const a = tips[i]
      const b = tips[(i + 1) % 3]
      const off = Math.abs(a[axis] - b[axis])
      if (off > 0 && off < Math.sin(STRAIGHTEN) * distance(a, b)) {
        a[axis] = b[axis] = (a[axis] + b[axis]) / 2
        break
      }
    }
  }

  const errors = points.map((p) =>
    Math.min(...tips.map((tip, i) => distanceToSegment(p, tip, tips[(i + 1) % 3]))),
  )
  return { name: 'triangle', path: polygon(tips), error: typical(errors) }
}

/** Tries every tilt in turn, then prefers a straight one if the best is nearly straight. */
function bestTilt(fit: (angle: number) => Candidate): Candidate {
  const degree = Math.PI / 180
  let best = { angle: 0, result: fit(0) }
  for (let angle = -44 * degree; angle <= 45 * degree; angle += degree) {
    const result = fit(angle)
    if (result.error < best.result.error) best = { angle, result }
  }
  return Math.abs(best.angle) < STRAIGHTEN ? fit(0) : best.result
}

/** The nearest of level, upright and the two in between, if it is close enough. */
function straighten(angle: number) {
  const quarter = Math.PI / 2
  const nearest = Math.round(angle / quarter) * quarter
  return Math.abs(angle - nearest) < STRAIGHTEN ? nearest : angle
}

function boxAround(points: Point[], angle: number) {
  const turned = points.map((p) => toFrame(p, [0, 0], angle))
  const xs = turned.map((p) => p[0])
  const ys = turned.map((p) => p[1])
  const [left, right] = [Math.min(...xs), Math.max(...xs)]
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)]
  return {
    center: fromFrame([(left + right) / 2, (top + bottom) / 2], [0, 0], angle),
    width: right - left,
    height: bottom - top,
  }
}

/** `sides` are left, right, top and bottom. */
function nearestSide([x, y]: Point, [left, right, top, bottom]: number[]) {
  const corners: Point[] = [[left, top], [right, top], [right, bottom], [left, bottom]]
  const [tl, tr, br, bl] = corners
  const away = [
    distanceToSegment([x, y], tl, bl),
    distanceToSegment([x, y], tr, br),
    distanceToSegment([x, y], tl, tr),
    distanceToSegment([x, y], bl, br),
  ]
  const nearest = Math.min(...away)
  return { side: away.indexOf(nearest), away: nearest }
}

function distanceToSegment(p: Point, a: Point, b: Point) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const along = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)
  const t = Math.min(1, Math.max(0, along))
  return distance(p, [a[0] + dx * t, a[1] + dy * t])
}

/** Where a point is, seen from `center` with the paper turned by `angle`. */
function toFrame([x, y]: Point, [cx, cy]: Point, angle: number): Point {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return [(x - cx) * cos + (y - cy) * sin, (y - cy) * cos - (x - cx) * sin]
}

function fromFrame([x, y]: Point, [cx, cy]: Point, angle: number): Point {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return [cx + x * cos - y * sin, cy + x * sin + y * cos]
}

/** Squares the errors first, so a few big misses count more than many tiny ones. */
function typical(errors: number[]) {
  return Math.sqrt(errors.reduce((sum, e) => sum + e * e, 0) / errors.length)
}

function polygon(points: Point[]) {
  return `M${points.map(toText).join(' L')} Z`
}
