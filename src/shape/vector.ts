import { SVGPathData } from 'svg-pathdata'
import type { Point } from './geometry'

/** A point that a line goes through. `into` and `out` pull the line into a curve; without them it is straight there. */
export type Knot = { at: Point; into?: Point; out?: Point }
export type Line = { knots: Knot[]; closed: boolean }
export type Slope = { from: Point; to: Point; stops: { at: number; color: string }[] }
export type Paint = string | Slope

/** One shape that you can move, color and bend. Lines inside its first one make holes in it. */
export type Shape = {
  id: number
  lines: Line[]
  fill: Paint | null
  stroke: string | null
  width: number // of the stroke
  seam?: number // a thin edge in its own color, against hairlines between two shapes that touch
  evenodd?: boolean
  opacity?: number
}
export type Box = { left: number; top: number; width: number; height: number }

let lastId = 0
export const newId = () => (lastId += 1)

const CLOSE = 0.01
const same = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < CLOSE

/** Reads anything that the `d` of a path can say. */
export function readPath(d: string): Line[] {
  const lines: Line[] = []
  let line: Line = { knots: [], closed: false }
  const { commands } = new SVGPathData(d).toAbs().normalizeHVZ(false).normalizeST().qtToC().aToC()
  for (const command of commands) {
    if (command.type === SVGPathData.MOVE_TO) {
      line = { knots: [{ at: [command.x, command.y] }], closed: false }
      lines.push(line)
    } else if (command.type === SVGPathData.CLOSE_PATH) {
      line.closed = true
      const start = line.knots[0]
      const end = line.knots[line.knots.length - 1]
      if (line.knots.length > 1 && same(start.at, end.at)) {
        line.knots.pop()
        if (end.into) start.into = end.into
      }
      // What comes after it without a new start goes on from the same spot.
      line = { knots: [{ at: start.at }], closed: false }
      lines.push(line)
    } else if (command.type === SVGPathData.LINE_TO) {
      line.knots.push({ at: [command.x, command.y] })
    } else if (command.type === SVGPathData.CURVE_TO) {
      line.knots[line.knots.length - 1].out = [command.x1, command.y1]
      line.knots.push({ at: [command.x, command.y], into: [command.x2, command.y2] })
    }
  }
  return lines.filter(({ knots }) => knots.length > 1)
}

const short = (value: number) => String(Math.round(value * 100) / 100)
const say = ([x, y]: Point) => `${short(x)} ${short(y)}`

export function writePath(lines: Line[]): string {
  return lines
    .map(({ knots, closed }) => {
      const parts = [`M${say(knots[0].at)}`]
      for (let i = 1; i < knots.length; i++) parts.push(step(knots[i - 1], knots[i]))
      if (!closed) return parts.join('')
      const [last, first] = [knots[knots.length - 1], knots[0]]
      if (last.out || first.into) parts.push(step(last, first))
      return `${parts.join('')}Z`
    })
    .join('')
}

const step = (from: Knot, to: Knot) =>
  from.out || to.into ? `C${say(from.out ?? from.at)} ${say(to.into ?? to.at)} ${say(to.at)}` : `L${say(to.at)}`

type Move = (point: Point) => Point
const moveKnot = ({ at, into, out }: Knot, move: Move): Knot => ({ at: move(at), ...(into && { into: move(into) }), ...(out && { out: move(out) }) })

/** The same shape somewhere else, turned or in another size. `grow` is what that does to the width of its lines. */
export function moveShape(shape: Shape, move: Move, grow = 1): Shape {
  const { fill } = shape
  return {
    ...shape,
    lines: shape.lines.map((line) => ({ ...line, knots: line.knots.map((knot) => moveKnot(knot, move)) })),
    fill: fill && typeof fill === 'object' ? { ...fill, from: move(fill.from), to: move(fill.to) } : fill,
    width: shape.width * grow,
    ...(shape.seam && { seam: shape.seam * grow }),
  }
}

/** Every piece of a line, as the four points of a curve. */
export function curvesOf({ knots, closed }: Line): [Point, Point, Point, Point][] {
  const curves = knots.slice(1).map((knot, i): [Knot, Knot] => [knots[i], knot])
  if (closed) curves.push([knots[knots.length - 1], knots[0]])
  return curves.map(([a, b]) => [a.at, a.out ?? a.at, b.into ?? b.at, b.at])
}

export const along = ([a, b, c, d]: [Point, Point, Point, Point], t: number): Point => {
  const u = 1 - t
  const mix = (i: 0 | 1) => u ** 3 * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t ** 3 * d[i]
  return [mix(0), mix(1)]
}

const STEPS = 8
/** Points along a line, close enough together to measure it with. */
export const flatten = (line: Line): Point[] =>
  curvesOf(line).flatMap((curve) => {
    const [a, b, c, d] = curve
    const straight = a === b && c === d
    return straight ? [a, d] : Array.from({ length: STEPS + 1 }, (_, i) => along(curve, i / STEPS))
  })

export function boxOf(points: Point[]): Box {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y] of points) {
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = Math.max(bottom, y)
  }
  return { left, top, width: right - left, height: bottom - top }
}

/** The room that shapes take, with the width of their lines. */
export function boxOfShapes(shapes: Shape[]): Box {
  const corners = shapes.flatMap((shape): Point[] => {
    const { left, top, width, height } = shapeBox(shape)
    const edge = shape.stroke ? shape.width / 2 : 0
    return [
      [left - edge, top - edge],
      [left + width + edge, top + height + edge],
    ]
  })
  return boxOf(corners)
}

const boxes = new WeakMap<Line[], Box>()
/** Remembered, because a photo has hundreds of shapes and they are asked for all the time. */
export function shapeBox({ lines }: Shape): Box {
  const known = boxes.get(lines)
  if (known) return known
  const box = boxOf(lines.flatMap(flatten))
  boxes.set(lines, box)
  return box
}

/** The shapes that are mostly in the part you circled. */
export function within(shapes: Shape[], near: Box): number[] {
  return shapes
    .filter((shape) => {
      const { left, top, width, height } = shapeBox(shape)
      const across = Math.min(left + width, near.left + near.width) - Math.max(left, near.left)
      const down = Math.min(top + height, near.top + near.height) - Math.max(top, near.top)
      return across > width * 0.7 && down > height * 0.7
    })
    .map(({ id }) => id)
}

export const together = (a: Box, b: Box): Box =>
  boxOf([
    [a.left, a.top],
    [a.left + a.width, a.top + a.height],
    [b.left, b.top],
    [b.left + b.width, b.top + b.height],
  ])

export function areaOf(points: Point[]) {
  let sum = 0
  for (let i = 0; i < points.length; i++) {
    const [[ax, ay], [bx, by]] = [points[i], points[(i + 1) % points.length]]
    sum += ax * by - bx * ay
  }
  return Math.abs(sum) / 2
}

export function isInside([x, y]: Point, outline: Point[]) {
  let inside = false
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [[ax, ay], [bx, by]] = [outline[i], outline[j]]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
  }
  return inside
}

// --- Bending a shape ---

export type Spot = { line: number; knot: number }

const change = (shape: Shape, line: number, make: (line: Line) => Line): Shape => ({
  ...shape,
  lines: shape.lines.map((one, i) => (i === line ? make(one) : one)),
})

/**
 * Pulls a point somewhere else. A traced line can have more points than you can see apart. The hidden ones
 * between it and the next one you see (`shown`) come along, less and less, so that the line stays smooth.
 */
export function pullKnot(shape: Shape, { line, knot }: Spot, [dx, dy]: Point, shown: Set<number>): Shape {
  return change(shape, line, (one) => {
    const n = one.knots.length
    const by = new Map([[knot, 1]])
    for (const way of [1, -1]) {
      const hidden: number[] = []
      for (let i = knot + way; ; i += way) {
        if (!one.closed && (i < 0 || i >= n)) break
        const at = (i + n) % n
        if (at === knot || shown.has(at)) break
        hidden.push(at)
      }
      hidden.forEach((at, i) => {
        const near = 1 - (i + 1) / (hidden.length + 1)
        by.set(at, Math.max(by.get(at) ?? 0, near * near * (3 - 2 * near)))
      })
    }
    const knots = one.knots.map((k, i) => {
      const share = by.get(i)
      return share === undefined ? k : moveKnot(k, ([x, y]) => [x + dx * share, y + dy * share])
    })
    return { ...one, knots }
  })
}

/** Whether the line goes through this point without a corner. */
export function isSmooth({ at, into, out }: Knot): boolean {
  if (!into || !out) return false
  const [ax, ay, bx, by] = [at[0] - into[0], at[1] - into[1], out[0] - at[0], out[1] - at[1]]
  const size = Math.hypot(ax, ay) * Math.hypot(bx, by)
  return size > 0 && ax * bx + ay * by > size * 0.985
}

/** Bends the line with the handle of a point. On a smooth point the other handle turns along. */
export function pullHandle(shape: Shape, { line, knot }: Spot, side: 'into' | 'out', to: Point): Shape {
  return change(shape, line, (one) => ({
    ...one,
    knots: one.knots.map((k, i) => {
      if (i !== knot) return k
      const next = { ...k, [side]: to }
      const other = side === 'into' ? 'out' : 'into'
      const far = k[other]
      if (!far || !isSmooth(k)) return next
      const [x, y] = k.at
      const size = Math.hypot(to[0] - x, to[1] - y) || 1
      const long = Math.hypot(far[0] - x, far[1] - y)
      return { ...next, [other]: [x - ((to[0] - x) / size) * long, y - ((to[1] - y) / size) * long] as Point }
    }),
  }))
}

/** Makes a corner round, or a round point a corner. */
export function turnKnot(shape: Shape, { line, knot }: Spot, smooth: boolean): Shape {
  return change(shape, line, (one) => {
    const n = one.knots.length
    const at = (i: number) => (one.closed ? one.knots[(i + n) % n] : one.knots[Math.max(0, Math.min(n - 1, i))]).at
    const [[ax, ay], [x, y], [bx, by]] = [at(knot - 1), at(knot), at(knot + 1)]
    const size = Math.hypot(bx - ax, by - ay) || 1
    const reach = ([px, py]: Point) => Math.hypot(px - x, py - y) / 3
    const [back, on] = [reach([ax, ay]), reach([bx, by])]
    const [wx, wy] = [(bx - ax) / size, (by - ay) / size]
    const round: Knot = { at: [x, y], into: [x - wx * back, y - wy * back], out: [x + wx * on, y + wy * on] }
    return { ...one, knots: one.knots.map((k, i) => (i === knot ? (smooth ? round : { at: k.at }) : k)) }
  })
}

/** Without this point. A line needs two of them, and a shape a line; else nothing is left. */
export function dropKnot(shape: Shape, { line, knot }: Spot): Shape | null {
  const next = change(shape, line, (one) => ({ ...one, knots: one.knots.filter((_, i) => i !== knot) }))
  const lines = next.lines.filter(({ knots, closed }) => knots.length > (closed ? 2 : 1))
  return lines.length > 0 ? { ...next, lines } : null
}

/** The nearest place on the outline, and how far that is. */
export function nearestOn(shape: Shape, [x, y]: Point): Spot & { t: number; away: number } {
  let best = { line: 0, knot: 0, t: 0, away: Infinity }
  shape.lines.forEach((one, line) =>
    curvesOf(one).forEach((curve, knot) => {
      for (let i = 0; i <= 24; i++) {
        const [px, py] = along(curve, i / 24)
        const away = Math.hypot(px - x, py - y)
        if (away < best.away) best = { line, knot, t: i / 24, away }
      }
    }),
  )
  return best
}

/** Puts a new point on the outline. The line does not change until you pull it. */
export function addKnot(shape: Shape, { line, knot, t }: Spot & { t: number }): Shape {
  return change(shape, line, (one) => {
    const [a, b, c, d] = curvesOf(one)[knot]
    const mix = (p: Point, q: Point): Point => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
    const next = (knot + 1) % one.knots.length
    const straight = !one.knots[knot].out && !one.knots[next].into
    if (straight) return { ...one, knots: one.knots.toSpliced(knot + 1, 0, { at: mix(a, d) }) }
    const [ab, bc, cd] = [mix(a, b), mix(b, c), mix(c, d)]
    const [abc, bcd] = [mix(ab, bc), mix(bc, cd)]
    const knots = one.knots.map((k, i) => ({ ...k, ...(i === knot && { out: ab }), ...(i === next && { into: cd }) }))
    return { ...one, knots: knots.toSpliced(knot + 1, 0, { at: mix(abc, bcd), into: abc, out: bcd }) }
  })
}

/** Which points there is room for on the screen. Corners go first, because they say most about the shape. */
export function knotsToShow({ knots }: Line, gap: number): Set<number> {
  const shown = new Set<number>()
  const taken = new Map<string, Point[]>()
  const cell = ([x, y]: Point) => [Math.floor(x / gap), Math.floor(y / gap)]
  const order = [...knots.keys()].sort((a, b) => Number(isSmooth(knots[a])) - Number(isSmooth(knots[b])) || a - b)
  for (const i of order) {
    const { at } = knots[i]
    const [cx, cy] = cell(at)
    let free = true
    for (let x = cx - 1; x <= cx + 1 && free; x++) {
      for (let y = cy - 1; y <= cy + 1 && free; y++) {
        free = !taken.get(`${x} ${y}`)?.some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < gap)
      }
    }
    if (!free) continue
    shown.add(i)
    const key = `${cx} ${cy}`
    taken.set(key, [...(taken.get(key) ?? []), at])
  }
  return shown
}

// --- To and from an SVG ---

const safe = (text: string) => text.replace(/[^#\w(),.%\s-]/g, '')

/** The shapes as a file that stays sharp at any size. */
export function writeSvg(shapes: Shape[], box: Box): string {
  const slopes: string[] = []
  const paths = shapes.map(({ lines, fill, stroke, width, seam, evenodd, opacity }) => {
    let paint = 'none'
    if (typeof fill === 'string') paint = safe(fill)
    else if (fill) {
      const id = `g${slopes.length + 1}`
      const stops = fill.stops.map(({ at, color }) => `<stop offset="${short(at)}" stop-color="${safe(color)}"/>`).join('')
      const [[x1, y1], [x2, y2]] = [fill.from, fill.to].map((p) => p.map(short))
      slopes.push(`    <linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops}</linearGradient>\n`)
      paint = `url(#${id})`
    }
    const edge = stroke ? ` stroke="${safe(stroke)}" stroke-width="${short(width)}"` : seam ? ` stroke="${paint}" stroke-width="${short(seam)}"` : ''
    const more = `${evenodd ? ' fill-rule="evenodd"' : ''}${opacity !== undefined && opacity < 1 ? ` opacity="${short(opacity)}"` : ''}`
    return `  <path fill="${paint}"${edge}${more} d="${writePath(lines)}"/>\n`
  })
  const [left, top, width, height] = [box.left, box.top, box.width, box.height].map(short)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}"` +
    ` stroke-linecap="round" stroke-linejoin="round">\n` +
    `${slopes.length > 0 ? `  <defs>\n${slopes.join('')}  </defs>\n` : ''}${paths.join('')}</svg>\n`
  )
}
