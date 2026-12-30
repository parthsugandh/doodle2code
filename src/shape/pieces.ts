import type { Point } from './geometry'
import { areaOf, boxOf, flatten, isInside, moveShape, newId, readPath, shapeBox, type Line, type Paint, type Shape } from './vector'

/** Reads the SVG of a tracer, which only has paths and gradients in it. There is no page here to open it on. */
export function readTraced(svg: string): Shape[] {
  const say = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]
  const slopes = new Map<string, Paint>()
  for (const [, tag, inside] of svg.matchAll(/<linearGradient([^>]*)>(.*?)<\/linearGradient>/gs)) {
    const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((name) => Number(say(tag, name)))
    const stops = [...inside.matchAll(/<stop([^>]*)>/g)].map(([, stop]) => ({
      at: parseFloat(say(stop, 'offset')!) / 100,
      color: say(stop, 'stop-color')!,
    }))
    slopes.set(`url(#${say(tag, 'id')})`, { from: [x1, y1], to: [x2, y2], stops })
  }
  return [...svg.matchAll(/<path([^>]*)>/g)].flatMap(([, tag]) => {
    const fill = say(tag, 'fill') ?? '#000000'
    const lines = readPath(say(tag, 'd') ?? '')
    if (lines.length === 0) return []
    const shape: Shape = { id: newId(), lines, fill: slopes.get(fill) ?? fill, stroke: null, width: 0, evenodd: true }
    const [x, y] = /translate\(([^)]*)\)/.exec(tag)?.[1].split(/[\s,]+/).map(Number) ?? [0, 0]
    return [x || y ? moveShape(shape, ([px, py]) => [px + x, py + (y || 0)]) : shape]
  })
}

type Piece = Omit<Shape, 'lines'> & { outer: Ring; holes: Ring[] }
type Ring = { line: Line; points: Point[]; area: number }

/** The letters of a word have one color, so a tracer makes them one shape. Here each gets a shape of its own, with its holes. */
export function split(shape: Shape): Piece[] {
  const rings = shape.lines
    .map((line): Ring => {
      const points = flatten(line)
      return { line, points, area: areaOf(points) }
    })
    .sort((a, b) => b.area - a.area)
  const { lines: _, ...look } = shape
  const pieces: Piece[] = []
  const depth = new Map<Ring, number>()
  const owner = new Map<Ring, Piece>()
  rings.forEach((ring, i) => {
    const around = rings.slice(0, i).findLast((other) => holds(other, ring))
    const deep = around ? depth.get(around)! + 1 : 0
    depth.set(ring, deep)
    if (deep % 2 === 1) {
      const piece = owner.get(around!)!
      piece.holes.push(ring)
      owner.set(ring, piece)
      return
    }
    const piece = { ...look, id: newId(), outer: ring, holes: [] }
    pieces.push(piece)
    owner.set(ring, piece)
  })
  return pieces
}

/** Two shapes that touch share an edge, so one point says too little. */
function holds(outer: Ring, inner: Ring) {
  if (inner.area >= outer.area) return false
  const every = Math.max(1, Math.floor(inner.points.length / 9))
  const some = inner.points.filter((_, i) => i % every === 0)
  return some.filter((point) => isInside(point, outer.points)).length > some.length / 2
}

const FULL = 0.85

const MANY = 400

/** The windows of a drawn house can be one shape as well. Each of them gets its own, so that you can move it. */
export function loosen(shape: Shape): Shape[] {
  if (shape.lines.length < 2 || shape.lines.length > MANY || shape.stroke || shape.lines.some(({ closed }) => !closed)) return [shape]
  return split(shape).map(({ outer, holes, ...look }) => ({ ...look, lines: [outer.line, ...holes.map(({ line }) => line)] }))
}

/**
 * A tracer cuts every shape out of what is behind it. Then a letter that you move leaves a hole. So here
 * the paper goes on under the letter, and the paper you see inside an "o" is a hole in that letter.
 */
export function layered(pieces: Piece[]): Shape[] {
  const all = pieces.toSorted((a, b) => b.outer.area - a.outer.area)
  const behind = new Map<Piece, Piece | undefined>()
  all.forEach((piece, i) => behind.set(piece, all.slice(0, i).findLast((other) => holds(other.outer, piece.outer))))
  const gone = new Set<Piece>()
  const shapes = all.map(({ outer, holes, ...look }, i) => {
    const piece = all[i]
    const kept = holes.filter((hole) => {
      const inside = all.filter((other) => behind.get(other) === piece && (holds(hole, other.outer) || isAlike(hole, other.outer)))
      const covered = inside.reduce((sum, other) => sum + other.outer.area, 0)
      if (covered < hole.area * FULL) return true
      const back = behind.get(piece)
      const sees = inside.filter((other) => other.outer.area > hole.area * FULL)
      if (!back || gone.has(piece) || sees.length !== 1 || typeof back.fill !== 'string' || sees[0].fill !== back.fill) return false
      gone.add(sees[0])
      return true
    })
    return { ...look, lines: [outer.line, ...kept.map(({ line }) => line)] }
  })
  return shapes.filter((_, i) => !gone.has(all[i]))
}

function isAlike(a: Ring, b: Ring) {
  const [one, two] = [boxOf(a.points), boxOf(b.points)]
  const off = Math.abs(one.left - two.left) + Math.abs(one.top - two.top) + Math.abs(one.width - two.width) + Math.abs(one.height - two.height)
  return off < (one.width + one.height) * 0.08 + 4
}

/** What a photo tracer made: nothing outside of the picture, not too much of it, and each part a shape of its own. */
export function tidy(shapes: Shape[], width: number, height: number, most: number): Shape[] {
  const [across, down] = [(x: number) => Math.max(0, Math.min(width, x)), (y: number) => Math.max(0, Math.min(height, y))]
  const cut = shapes
    .map((shape) => moveShape(shape, ([x, y]) => [across(x), down(y)]))
    .flatMap(split)
    .map(({ outer, holes, ...look }) => ({ shape: { ...look, lines: [outer.line, ...holes.map(({ line }) => line)] }, area: outer.area }))
    .filter(({ area }) => area > 1)
  // Every shape lies on a larger one, so leaving out the smallest never leaves a hole.
  const least = cut.length > most ? cut.map(({ area }) => area).sort((a, b) => b - a)[most - 1] : 0
  return cut
    .filter(({ area }) => area >= least)
    .map(({ shape }, i) => {
      const box = shapeBox(shape)
      if (i > 0 || box.width < width - 1 || box.height < height - 1) return shape
      const corners: Point[] = [[0, 0], [width, 0], [width, height], [0, height]]
      return { ...shape, lines: [{ knots: corners.map((at) => ({ at })), closed: true }] }
    })
}
