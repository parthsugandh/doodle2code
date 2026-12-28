import { distance, type Point } from '../shape/geometry'

const HEAD = 18 // how long the two short strokes of the arrow's head are
const LOOK_BACK = 26 // the head points the way the line went over this distance

/** The line you pull out, rounded, with an arrow's head on its end. */
export function arrowPath(points: Point[]): { line: string; head: string } {
  const end = points[points.length - 1]
  const text = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`
  let line = `M${text(points[0])}`
  // Curve from the middle of one piece to the middle of the next, so there are no corners.
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i]
    const [nextX, nextY] = points[i + 1]
    line += `Q${text(points[i])} ${text([(x + nextX) / 2, (y + nextY) / 2])}`
  }
  line += `L${text(end)}`

  const from = points.findLast((p) => distance(p, end) > LOOK_BACK) ?? points[0]
  if (distance(from, end) < HEAD) return { line, head: '' }
  const angle = Math.atan2(end[1] - from[1], end[0] - from[0])
  const side = (turn: number): Point => [
    end[0] - HEAD * Math.cos(angle + turn),
    end[1] - HEAD * Math.sin(angle + turn),
  ]
  return { line, head: `M${text(side(0.55))}L${text(end)}L${text(side(-0.55))}` }
}
