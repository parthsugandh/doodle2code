import type { InkPoint } from '../ink/stroke'
import { boundsOf, distance, type Point } from '../shape/geometry'
import { joinStrokes } from '../shape/joinStrokes'
import { perfectShape, type PerfectShape } from '../shape/perfectShape'
import { readShape, type Shape } from '../shape/readShape'
import { smoothPath } from '../shape/smoothPath'
import { createLine, type DrawnStroke, type StrokeStyle } from './drawing'

/** Kept with a drawn shape, so that it can be changed or added to later. */
export type ShapeInfo = {
  drawn: InkPoint[] // what the Pencil did, joined up if it took several strokes
  read: Shape
  perfect: PerfectShape | null // null when no exact shape is close enough
  usePerfect: boolean
  smoothness: number // for your own version; 0 to 1
}

const SMOOTHNESS = 0.4

/**
 * Adds a stroke made with the shape tool. If it meets the end of an unfinished shape, it
 * becomes part of that shape, so a triangle can be drawn as three lines. There is no
 * moment when a shape is "done": it can be continued until its outline is closed.
 * Returns null for a tap.
 */
export function addShape(strokes: DrawnStroke[], points: InkPoint[], style: StrokeStyle) {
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
  const perfect = perfectShape(read)
  const info = { drawn, read, perfect, usePerfect: perfect !== null, smoothness: SMOOTHNESS }
  const shape = { ...createLine(pathOf(info), style), shape: info }
  return { strokes: [...rest, shape], id: shape.id }
}

/** Changes how one shape is cleaned up. It keeps its place and its id. */
export function changeShape(
  strokes: DrawnStroke[],
  id: number,
  change: Partial<Pick<ShapeInfo, 'usePerfect' | 'smoothness'>>,
): DrawnStroke[] {
  return strokes.map((stroke) => {
    if (stroke.id !== id || !stroke.shape) return stroke
    const info = { ...stroke.shape, ...change }
    return { ...createLine(pathOf(info), stroke), id, shape: info }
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

function pathOf({ read, perfect, usePerfect, smoothness }: ShapeInfo) {
  return usePerfect && perfect ? perfect.path : smoothPath(read, smoothness)
}
