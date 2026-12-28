import { fitCubic } from 'fit-curve'
import { direction } from './findCorners'
import { distance, toText, type Point } from './geometry'
import { sectionsOf, type Shape } from './readShape'

// How far the curve may stray from the drawn line, as a share of the shape's size.
const CLOSEST = 0.004
const LOOSEST = 0.05

const TANGENT_REACH = 5 // points used to judge which way a line sets off

/**
 * Draws the shape with as few curves as the smoothness allows. `smoothness` goes from
 * 0 (follow my hand closely) to 1 (as simple as possible). Corners always stay.
 */
export function smoothPath(shape: Shape, smoothness: number): string {
  const allowed = shape.size * (CLOSEST + (LOOSEST - CLOSEST) * smoothness ** 2)
  const round = shape.closed && shape.corners.length === 0

  const curves = sectionsOf(shape)
    .map(withoutRepeats)
    .filter((section) => section.length > 1)
    .flatMap((section) => {
      let setOff: Point
      let arrive: Point
      if (round) {
        // The line starts and ends at the same spot, so give both ends the same
        // direction. Otherwise you would see a kink where they meet.
        setOff = direction(shape.points, -TANGENT_REACH, 2 * TANGENT_REACH)
        arrive = [-setOff[0], -setOff[1]]
      } else {
        setOff = headingFrom(section)
        arrive = headingFrom([...section].reverse())
      }
      // fit-curve wants the error squared.
      return fitCubic<Point>(section, setOff, arrive, allowed ** 2)
    })

  const path = curves.map(([, a, b, end]) => ` C${toText(a)} ${toText(b)} ${toText(end)}`)
  return `M${toText(curves[0][0])}${path.join('')}${shape.closed ? ' Z' : ''}`
}

/** Which way a line sets off from its first point, averaged over the first few. */
function headingFrom(section: Point[]): Point {
  const [startX, startY] = section[0]
  let dx = 0
  let dy = 0
  for (const [x, y] of section.slice(1, TANGENT_REACH + 1)) {
    dx += x - startX
    dy += y - startY
  }
  const length = Math.hypot(dx, dy) || 1
  return [dx / length, dy / length]
}

function withoutRepeats(section: Point[]) {
  return section.filter((p, i) => i === 0 || distance(p, section[i - 1]) > 1e-6)
}
