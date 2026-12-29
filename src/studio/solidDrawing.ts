import type { DrawnStroke } from '../draw/drawing'
import { outlineOf } from '../draw/shapes'
import { pointsAlong } from '../shape/flatten'
import { boundsOf, distance, type Point } from '../shape/geometry'
import { bodyOf, frameOf } from './things'

/** What you drew, ready to get thickness: the middle is at 0, 0 and up is up. */
export type Drawing = {
  id: number
  parts: Point[][] // closed outlines, which become solid
  lines: Line[] // all other ink, which becomes round and lies on top
  deep: number // half of how thick it is to begin with
}
export type Line = { points: Point[]; closed: boolean; radius: number; color: string; inside: boolean }

/** Half the size of a solid, measured in `unit`s. A long thin thing gets a bigger unit, or it would have no depth. */
export function sizeIn({ width, height }: { width: number; height: number }) {
  const unit = Math.max(Math.min(width, height) / 2, Math.max(width, height) / 6)
  return { unit, wide: width / 2 / unit, tall: height / 2 / unit }
}

const PART_DEEP = 0.28
const FINEST = 0.012 // units; less than this between two points cannot be seen

let lastId = 0
const drawings = new WeakMap<DrawnStroke[], Drawing>()

export function drawingOf(strokes: DrawnStroke[]): Drawing {
  let drawing = drawings.get(strokes)
  if (!drawing) drawings.set(strokes, (drawing = read(strokes)))
  return drawing
}

function read(strokes: DrawnStroke[]): Drawing {
  const frame = frameOf(strokes)
  const { unit } = sizeIn(frame)
  const [middleX, middleY] = [frame.left + frame.width / 2, frame.top + frame.height / 2]
  const own = ([x, y]: Point | [number, number, number]): Point => [(x - middleX) / unit, (middleY - y) / unit]

  const body = bodyOf(strokes)
  const outline = body && pointsAlong(body.path).map(own)
  const parts = outline ? [plain(apart(outline, true))] : []
  const lines: Line[] = []
  for (const stroke of strokes) {
    if (stroke === body?.stroke) continue
    const closed = stroke.shape?.read.closed ?? false
    const points = apart(closed ? pointsAlong(outlineOf(stroke.shape!)).map(own) : stroke.points.map(own), closed)
    const { left, right, top, bottom } = boundsOf(points)
    const inside = outline !== null && contains(outline, [(left + right) / 2, (top + bottom) / 2])
    // The roof of a house is as solid as the house. A window in it is not.
    if (closed && outline && !inside) parts.push(plain(points))
    else lines.push({ points, closed, radius: stroke.size / 2 / unit, color: stroke.color, inside })
  }
  lastId += 1
  const thickest = Math.max(0, ...lines.map((l) => l.radius))
  return { id: lastId, parts, lines, deep: parts.length > 0 ? PART_DEEP : Math.max(0.04, thickest) }
}

/** Without points on top of each other. Those have no direction, and break the sides. */
function apart(points: Point[], closed: boolean): Point[] {
  const left = points.filter((p, i) => i === 0 || distance(p, points[i - 1]) > FINEST)
  while (closed && left.length > 3 && distance(left[0], left.at(-1)!) <= FINEST) left.pop()
  return left
}

const SEEN = 0.0025 // units; an edge that is off by less looks the same
const LONGEST = 24 // points that may be left out in a row

/** An outline with only the points that shape it. Fewer points make a solid much faster to build. */
function plain(outline: Point[]): Point[] {
  const left: Point[] = []
  let from = 0
  while (from < outline.length) {
    left.push(outline[from])
    let to = from + 1
    while (to < outline.length && to - from < LONGEST) {
      const [a, b] = [outline[from], outline[(to + 1) % outline.length]]
      const long = distance(a, b) || 1
      const off = ([x, y]: Point) => Math.abs((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / long
      if (outline.slice(from + 1, to + 1).some((p) => off(p) > SEEN)) break
      to += 1
    }
    from = to
  }
  return left.length > 2 ? left : outline
}

function contains(outline: Point[], [x, y]: Point) {
  let inside = false
  outline.forEach(([x1, y1], i) => {
    const [x2, y2] = outline[(i + 1) % outline.length]
    if (y1 > y !== y2 > y && x > x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) inside = !inside
  })
  return inside
}

/**
 * Where every point ends up when the edge moves inwards. Each one walks away from the nearest edge
 * until it is far enough, or until there is no more room. So at a sharp tip the two sides meet in the
 * middle, and never cross.
 */
export function inwards(outline: Point[], far: number): Point[] {
  const known = moves.get(outline)
  if (known?.far === far) return known.to
  const to = moveIn(outline, far)
  moves.set(outline, { far, to })
  return to
}
const moves = new WeakMap<Point[], { far: number; to: Point[] }>() // it takes a while, and you may be dragging the thickness

function moveIn(outline: Point[], far: number): Point[] {
  const step = far / 10
  const middle = (i: number): Point => {
    const [a, b, c] = [outline.at(i - 1)!, outline[i], outline[(i + 1) % outline.length]]
    const one = distance(a, b) || 1
    const two = distance(b, c) || 1
    return [(b[1] - a[1]) / one + (c[1] - b[1]) / two, (a[0] - b[0]) / one + (b[0] - c[0]) / two]
  }
  const [x, y] = middle(0)
  const long = Math.hypot(x, y) || 1
  const near = Math.min(step, 0.01)
  const side = contains(outline, [outline[0][0] + (x / long) * near, outline[0][1] + (y / long) * near]) ? 1 : -1
  const moved = outline.map((start, i): Point | null => {
    const [dx, dy] = middle(i)
    const size = Math.hypot(dx, dy) || 1
    // The first step is straight away from its own edge, and tiny where a tip is thin.
    const first = [step, step / 5, step / 25, step / 125]
      .map((go): Point => [start[0] + ((dx * side) / size) * go, start[1] + ((dy * side) / size) * go])
      .find((to) => contains(outline, to))
    if (!first) return null
    let at = first
    for (let k = 0; k < 150; k++) {
      const { away, to } = nearest(outline, at)
      if (away >= far * 0.995 || away === 0) break
      // Half as far as there is room for, so it never comes out at the other side.
      const go = Math.min(step, far - away, away / 2) / away
      at = [at[0] + (at[0] - to[0]) * go, at[1] + (at[1] - to[1]) * go]
    }
    return at
  })
  // At the very end of a tip nobody can move. Those points go where their neighbor went.
  const found = moved.findIndex((p) => p !== null)
  if (found < 0) return outline
  let last = moved[found]!
  for (let k = 0; k < moved.length; k++) {
    const i = (found + k) % moved.length
    last = moved[i] ??= last
  }
  return moved as Point[]
}

function nearest(outline: Point[], [x, y]: Point) {
  let best = Infinity
  let to: Point = outline[0]
  for (let i = 0; i < outline.length; i++) {
    const [ax, ay] = outline[i]
    const [bx, by] = outline[(i + 1) % outline.length]
    const [dx, dy] = [bx - ax, by - ay]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
    const [px, py] = [ax + dx * t, ay + dy * t]
    const away = (px - x) ** 2 + (py - y) ** 2
    if (away < best) {
      best = away
      to = [px, py]
    }
  }
  return { away: Math.sqrt(best), to }
}
