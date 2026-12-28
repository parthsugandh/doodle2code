import type { Point } from './geometry'

// readShape puts 120 points along the size of a shape, so these are shares of its size.
const FAR = 14
const NEAR = 7

const MIN_TURN = (40 * Math.PI) / 180

// Measured on 40 hands: real corners scored 0.84 or more, the ends of ovals 0.80 or less.
const MIN_SHARPNESS = 0.82

/**
 * Finds the corners, as positions in `points`, which must be evenly spaced.
 *
 * Looking only at how much the line turns is not enough: the end of a long oval turns a
 * lot too. The difference shows when you look closer. A corner turns just as much, but a
 * curve turns only about half as much over half the distance.
 */
export function findCorners(points: Point[], closed: boolean): number[] {
  const found: { index: number; score: number }[] = []
  for (let i = 0; i < points.length; i++) {
    const room = closed ? points.length : Math.min(i, points.length - 1 - i)
    if (room < NEAR) continue
    const far = turnAt(points, i, Math.min(FAR, room))
    const near = turnAt(points, i, NEAR)
    if (far >= MIN_TURN && near >= MIN_SHARPNESS * far) {
      found.push({ index: i, score: near + far })
    }
  }

  // Points next to a corner look like corners too. Keep the clearest in each group.
  const corners: number[] = []
  for (const { index } of found.sort((a, b) => b.score - a.score)) {
    const clear = corners.every((c) => {
      const apart = Math.abs(c - index)
      return Math.min(apart, closed ? points.length - apart : apart) >= NEAR + 1
    })
    if (clear) corners.push(index)
  }
  return corners.sort((a, b) => a - b)
}

/** How sharply the line turns at a point, judged from `reach` points on each side. */
function turnAt(points: Point[], i: number, reach: number) {
  const [inX, inY] = direction(points, i - reach, reach)
  const [outX, outY] = direction(points, i, reach)
  return Math.abs(Math.atan2(inX * outY - inY * outX, inX * outX + inY * outY))
}

/** The overall direction of a run of points. It uses all of them, so wobbles cancel out. */
export function direction(points: Point[], from: number, reach: number): Point {
  let dx = 0
  let dy = 0
  for (let k = 0; k <= reach; k++) {
    const [x, y] = points[(from + k + points.length) % points.length]
    dx += (k - reach / 2) * x
    dy += (k - reach / 2) * y
  }
  const length = Math.hypot(dx, dy) || 1
  return [dx / length, dy / length]
}
