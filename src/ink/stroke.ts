import { getStroke } from 'perfect-freehand'

/** One spot the Pencil touched. Pressure goes from 0 (barely) to 1 (hard). */
export type InkPoint = [x: number, y: number, pressure: number]

/** Line width in pixels at medium pressure. */
export const DEFAULT_THICKNESS = 7

/** How much pressure changes the width (0 = not at all). */
export const DEFAULT_THINNING = 0.6

// These numbers decide how the ink feels. Try changing them on the iPad.
const INK_STYLE = {
  smoothing: 0.5, // how soft the edges are
  streamline: 0.4, // how much wobble is removed; higher lags further behind
}

/**
 * Turns Pencil points into the `d` text of an SVG path.
 *
 * The path is not a line down the middle. It is the outline around the ink,
 * filled in, which is how one stroke can be thin in one place and thick in another.
 */
export function strokeToPath(
  points: InkPoint[],
  thickness = DEFAULT_THICKNESS,
  thinning = DEFAULT_THINNING,
): string {
  // Given one point, perfect-freehand adds a second one a pixel away, which makes
  // a lopsided dot. Repeating the point ourselves gives a round one.
  const input = points.length === 1 ? [points[0], points[0]] : points
  const outline = getStroke(input, {
    ...INK_STYLE,
    size: thickness,
    thinning,
    simulatePressure: false, // use the Pencil's real pressure, not a guess from speed
    last: true, // always reach the newest point; without this, fast ink trails the Pencil
  })
  if (outline.length < 3) return ''

  // Joining the outline's corners with straight lines would look jagged. Instead,
  // each corner pulls a curve (Q) that runs between the midpoints on either side.
  const corner = (i: number) => outline[i % outline.length]
  const midpoint = (i: number) => {
    const [x1, y1] = corner(i)
    const [x2, y2] = corner(i + 1)
    return toText((x1 + x2) / 2, (y1 + y2) / 2)
  }

  let path = `M${midpoint(0)}`
  for (let i = 1; i <= outline.length; i++) {
    const [x, y] = corner(i)
    path += ` Q${toText(x, y)} ${midpoint(i)}`
  }
  return `${path} Z`
}

function toText(x: number, y: number) {
  return `${x.toFixed(2)},${y.toFixed(2)}`
}
