import type { InkPoint } from '../ink/stroke'
import { distance, sizeOf, type Point } from './geometry'

// Ends join when they are this close, as a share of the longer stroke, within limits
// in page units (about 3 mm to 9 mm on paper).
const NEAR = 0.15
const NEAREST = 15
const FARTHEST = 45

const END_SHARE = 0.15 // how much of each end may be trimmed where two lines cross

/**
 * Makes one stroke out of two whose ends (nearly) meet, turning them round if needed.
 * Returns null if they do not meet at their ends.
 */
export function joinStrokes(a: InkPoint[], b: InkPoint[]): InkPoint[] | null {
  const longer = Math.max(sizeOf(a.map(toPoint)), sizeOf(b.map(toPoint)))
  const allowed = Math.min(FARTHEST, Math.max(NEAREST, NEAR * longer))
  const [backA, backB] = [[...a].reverse(), [...b].reverse()]

  const ways = [[a, b], [a, backB], [backA, b], [backA, backB]].map(([first, second]) => ({
    first,
    second,
    gap: distance(toPoint(first[first.length - 1]), toPoint(second[0])),
  }))
  const best = ways.sort((p, q) => p.gap - q.gap)[0]
  return best.gap <= allowed ? connect(best.first, best.second) : null
}

/** Puts `b` after `a`. If they cross near the join, what sticks out past the crossing goes. */
function connect(a: InkPoint[], b: InkPoint[]): InkPoint[] {
  const reachA = Math.ceil(a.length * END_SHARE)
  const reachB = Math.ceil(b.length * END_SHARE)
  for (let i = a.length - 1; i > a.length - 1 - reachA && i > 0; i--) {
    for (let j = 1; j <= reachB && j < b.length; j++) {
      const crossing = crossingOf(a[i - 1], a[i], b[j - 1], b[j])
      if (crossing) return [...a.slice(0, i), crossing, ...b.slice(j)]
    }
  }
  return [...a, ...b]
}

/** Where two short lines cross, or null if they do not. */
function crossingOf(a: InkPoint, b: InkPoint, c: InkPoint, d: InkPoint): InkPoint | null {
  const [abX, abY, cdX, cdY] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]]
  const slant = abX * cdY - abY * cdX
  if (slant === 0) return null
  const t = ((c[0] - a[0]) * cdY - (c[1] - a[1]) * cdX) / slant
  const u = ((c[0] - a[0]) * abY - (c[1] - a[1]) * abX) / slant
  if (t < 0 || t > 1 || u < 0 || u > 1) return null
  return [a[0] + abX * t, a[1] + abY * t, a[2]]
}

function toPoint([x, y]: InkPoint): Point {
  return [x, y]
}
