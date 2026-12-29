/**
 * How a solid stands, in degrees: its top towards you, its front to the right, and rolled to the
 * left. Work from before you could roll things has only the first two.
 */
export type Turn = [tip: number, turn: number, roll?: number]

type Matrix = number[][] // three rows of three
const RADIANS = Math.PI / 180

function matrixOf([tip, turn, roll = 0]: Turn): Matrix {
  const [a, b, c] = [tip, turn, roll].map((d) => [Math.cos(d * RADIANS), Math.sin(d * RADIANS)])
  return times(times([[1, 0, 0], [0, a[0], -a[1]], [0, a[1], a[0]]], [[b[0], 0, b[1]], [0, 1, 0], [-b[1], 0, b[0]]]), [
    [c[0], -c[1], 0],
    [c[1], c[0], 0],
    [0, 0, 1],
  ])
}

const times = (a: Matrix, b: Matrix): Matrix =>
  a.map((row) => [0, 1, 2].map((j) => row.reduce((sum, value, k) => sum + value * b[k][j], 0)))

/** From -180 to 180. */
export const around = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180
const between = (a: number, b: number) => Math.abs(around(a - b))
const tidy = (degrees: number) => Math.round(around(degrees) * 10) / 10 || 0

/** Every way to stand can be said in two ways. This takes the one closest to how it was said before. */
function turnOf(m: Matrix, before: Turn): Turn {
  const turn = Math.asin(Math.max(-1, Math.min(1, m[0][2])))
  const straight = Math.abs(m[0][2]) > 0.99999 // seen from the side, tipping and rolling are the same
  const roll = straight ? (before[2] ?? 0) * RADIANS : Math.atan2(-m[0][1], m[0][0])
  const tip = straight ? Math.atan2(m[1][0], m[1][1]) * Math.sign(m[0][2]) - roll * Math.sign(m[0][2]) : Math.atan2(-m[1][2], m[2][2])
  const one = [tip, turn, roll].map((r) => r / RADIANS)
  const other = [one[0] + 180, 180 - one[1], one[2] + 180]
  const far = (t: number[]) => t.reduce((sum, d, i) => sum + between(d, before[i] ?? 0), 0)
  const [x, y, z] = (far(other) < far(one) ? other : one).map(tidy)
  return [x, y, z]
}

/** Rolls it under your finger, like a ball: the part you touch goes where your finger goes. */
export function rolled(before: Turn, right: number, down: number): Turn {
  const angle = Math.hypot(right, down)
  if (angle === 0) return before
  const [x, y] = [down / angle, right / angle] // it turns around the line across your movement
  const [c, s] = [Math.cos(angle * RADIANS), Math.sin(angle * RADIANS)]
  const by = [
    [c + x * x * (1 - c), x * y * (1 - c), y * s],
    [x * y * (1 - c), c + y * y * (1 - c), -x * s],
    [-y * s, x * s, c],
  ]
  return turnOf(times(by, matrixOf(before)), before)
}
