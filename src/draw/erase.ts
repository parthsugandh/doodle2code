import type { InkPoint } from '../ink/stroke'
import { boundsOf, toText, type Point } from '../shape/geometry'
import { createLine, createStroke, type DrawnStroke } from './drawing'

/**
 * Rubs out whatever the eraser passed over while moving between two spots. A stroke cut
 * in the middle becomes two. Returns the same list if nothing was touched.
 */
export function erase(
  strokes: DrawnStroke[],
  from: Point,
  to: Point,
  radius: number,
  wholeStrokes = false,
): DrawnStroke[] {
  let changed = false
  const left = strokes.flatMap((stroke) => {
    // Lines have round ends that stick out by half their width. Cutting the middle of
    // the line that much earlier makes the ink stop right at the eraser's edge.
    const reach = radius + stroke.size / 2
    if (isFarAway(stroke, from, to, reach)) return [stroke]
    const pieces = piecesLeft(stroke.points, from, to, reach)
    if (!pieces) return [stroke]
    changed = true
    return wholeStrokes ? [] : pieces.map((points) => redraw(points, stroke))
  })
  return changed ? left : strokes
}

function redraw(points: InkPoint[], stroke: DrawnStroke) {
  if (!stroke.isLine) return createStroke(points, stroke)
  return createLine(`M${points.map(([x, y]) => toText([x, y])).join(' L')}`, stroke)
}

/** A quick check that skips most strokes, so that erasing stays fast on a full page. */
function isFarAway({ points }: DrawnStroke, from: Point, to: Point, reach: number) {
  const box = boundsOf(points)
  return (
    Math.max(from[0], to[0]) + reach < box.left ||
    Math.min(from[0], to[0]) - reach > box.right ||
    Math.max(from[1], to[1]) + reach < box.top ||
    Math.min(from[1], to[1]) - reach > box.bottom
  )
}

/** The parts outside the eraser, or null if it missed. */
function piecesLeft(points: InkPoint[], from: Point, to: Point, reach: number) {
  const isErased = (p: InkPoint) => distanceToPath(p, from, to) < reach
  const pieces: InkPoint[][] = []
  let piece: InkPoint[] = []
  let touched = false
  const endPiece = () => {
    if (piece.length > 1) pieces.push(piece)
    piece = []
  }

  let before = points[0]
  let wasErased = isErased(before)
  if (wasErased) touched = true
  else piece.push(before)

  for (const point of points.slice(1)) {
    // Quick strokes have points far apart, so look between them too, one unit at a time.
    const steps = Math.max(1, Math.ceil(Math.hypot(point[0] - before[0], point[1] - before[1])))
    let previous = before
    for (let i = 1; i <= steps; i++) {
      const here = i === steps ? point : between(before, point, i / steps)
      const erased = isErased(here)
      if (erased && !wasErased) {
        touched = true
        piece.push(previous)
        endPiece()
      } else if (!erased && (wasErased || i === steps)) {
        // Only cuts add points. The rest of the line keeps its own, so it does not move.
        piece.push(here)
      }
      wasErased = erased
      previous = here
    }
    before = point
  }
  endPiece()
  return touched ? pieces : null
}

function between(a: InkPoint, b: InkPoint, t: number): InkPoint {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function distanceToPath([x, y]: InkPoint, from: Point, to: Point) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const along = ((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy || 1)
  const t = Math.min(1, Math.max(0, along))
  return Math.hypot(x - from[0] - dx * t, y - from[1] - dy * t)
}
