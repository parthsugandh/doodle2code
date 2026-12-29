import { DEFAULT_THINNING, type InkPoint } from '../ink/stroke'
import { boundsOf, distance, type Point } from '../shape/geometry'
import { joinStrokes } from '../shape/joinStrokes'
import { perfectShape, type PerfectShape } from '../shape/perfectShape'
import { readShape, type Shape } from '../shape/readShape'
import { smoothPath } from '../shape/smoothPath'
import type { ReadyShape } from '../studio/readyShapes'
import { createLine, createStroke, type DrawnStroke, type StrokeStyle } from './drawing'

/**
 * How a line is cleaned up. Sketch keeps the ink with its thick and thin parts, smooth
 * calms the wobbles, and perfect swaps in the exact shape.
 */
export type Finish = 'sketch' | 'smooth' | 'perfect'

/** Kept with a drawn shape, so that it can be changed or added to later. */
export type ShapeInfo = {
  drawn: InkPoint[] // what the Pencil did, joined up if it took several strokes
  read: Shape
  perfect: PerfectShape | null // null when no exact shape is close enough
  finish: Finish // perfect falls back to smooth when there is no exact shape
  smoothness: number // for the smooth finish; 0 to 1
  ready?: ReadyShape // when it was added instead of drawn
}

const SMOOTHNESS = 0.4

/**
 * Adds a stroke. If it meets the end of an unfinished shape, it
 * becomes part of that shape, so a triangle can be drawn as three lines. There is no
 * moment when a shape is "done": it can be continued until its outline is closed.
 * Returns null for a tap.
 */
export function addShape(
  strokes: DrawnStroke[],
  points: InkPoint[],
  style: StrokeStyle,
  finish: Finish,
) {
  if (!readShape(points)) return null

  let drawn = points
  let rest = strokes
  // One stroke can join two shapes, one at each end. Look at the newest first.
  for (const other of [...strokes].reverse()) {
    const info = other.shape
    if (!info || info.read.closed) continue
    if (other.color !== style.color || other.size !== style.size) continue
    const joined = joinStrokes(info.drawn, drawn)
    if (!joined) continue
    drawn = joined
    rest = rest.filter((s) => s !== other)
    if (readShape(drawn)?.closed) break
  }

  const read = readShape(drawn)
  if (!read) return null
  const info = { drawn, read, perfect: perfectShape(read), finish, smoothness: SMOOTHNESS }
  const shape = redrawShape(info, style)
  return { strokes: [...rest, shape], id: shape.id }
}

/** Changes how one shape is cleaned up. It keeps its place and its id. */
export function changeShape(
  strokes: DrawnStroke[],
  id: number,
  change: Partial<Pick<ShapeInfo, 'finish' | 'smoothness'>>,
): DrawnStroke[] {
  return strokes.map((stroke) => {
    if (stroke.id !== id || !stroke.shape) return stroke
    return { ...redrawShape({ ...stroke.shape, ...change }, stroke), id }
  })
}

const FINGERTIP = 15 // how far from a line still counts as touching it

/** The topmost shape under a tap: on its line, or anywhere inside it if it is closed. */
export function shapeAt(strokes: DrawnStroke[], tap: Point): DrawnStroke | undefined {
  const shapes = strokes.filter((s) => s.shape).reverse()
  const onLine = shapes.find((s) =>
    s.points.some((p) => distance([p[0], p[1]], tap) < FINGERTIP + s.size / 2),
  )
  return onLine ?? shapes.find((s) => s.shape?.read.closed && isInside(s.points, tap))
}

function isInside(points: InkPoint[], [x, y]: Point) {
  const { left, top, right, bottom } = boundsOf(points)
  if (x < left || x > right || y < top || y > bottom) return false
  // Go left from the tap and count the lines crossed: an odd number means inside.
  let inside = false
  points.forEach(([x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length]
    if (y1 > y !== y2 > y && x > x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) inside = !inside
  })
  return inside
}

function redrawShape(info: ShapeInfo, { color, size }: StrokeStyle): DrawnStroke {
  const stroke =
    info.finish === 'sketch'
      ? createStroke(info.drawn, { color, size, thinning: DEFAULT_THINNING })
      : createLine(outlineOf(info), { color, size, thinning: 0 })
  return { ...stroke, shape: info }
}

/** The middle of the line. For a closed shape, this is also the edge of its inside. */
export function outlineOf(info: ShapeInfo): string {
  const { read, perfect, finish, smoothness } = info
  if (finish === 'perfect' && perfect) return perfect.path
  let path = outlines.get(info)
  if (path === undefined) outlines.set(info, (path = smoothPath(read, smoothness)))
  return path
}

// Working out a curve takes a while and it is needed often, but a shape never changes: it gets replaced.
const outlines = new WeakMap<ShapeInfo, string>()

/** Makes a drawing wider or narrower than it is tall. The lines keep their own thickness. */
export function squeeze(strokes: DrawnStroke[], across: number, down: number): DrawnStroke[] {
  const own = ([x, y, force]: InkPoint): InkPoint => [x * across, y * down, force]
  return strokes.map((stroke) => {
    const points = stroke.points.map(own)
    if (stroke.shape) {
      const drawn = stroke.shape.drawn.map(own)
      const read = readShape(drawn)
      if (!read) return stroke
      return { ...redrawShape({ ...stroke.shape, drawn, read, perfect: perfectShape(read) }, stroke), id: stroke.id }
    }
    if (!stroke.isLine) return { ...createStroke(points, stroke), id: stroke.id }
    return { ...stroke, points, path: `M${points.map(([x, y]) => `${x} ${y}`).join(' L')}` }
  })
}
