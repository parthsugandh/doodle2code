import { boundsOf, type Point } from '../shape/geometry'

export type Box = { left: number; top: number; width: number; height: number }

const SMALLEST = 16 // a tap still has some size, so it can pick what is under it

/** Everything that is mostly in your circle or, when nothing is, the one thing your circle is in. */
export function pickAllCircled<T extends { box: Box }>(circle: Point[], targets: T[]): T[] {
  const { left, top, right, bottom } = boundsOf(circle)
  const inside = targets.filter(({ box }) => {
    const across = Math.min(right, box.left + box.width) - Math.max(left, box.left)
    const down = Math.min(bottom, box.top + box.height) - Math.max(top, box.top)
    return across > 0 && down > 0 && across * down >= box.width * box.height * 0.6
  })
  if (inside.length > 0) return inside
  const best = pickCircled(circle, targets)
  return best ? [best] : []
}

/**
 * What you circled: the one whose place looks most like your circle. The circle may cut
 * through it a little, or lie inside something big, but it has to be mostly one or the other.
 */
export function pickCircled<T extends { box: Box }>(circle: Point[], targets: T[]): T | null {
  const { left, top, right, bottom } = boundsOf(circle)
  const [x, y] = [(left + right) / 2, (top + bottom) / 2]
  const width = Math.max(right - left, SMALLEST)
  const height = Math.max(bottom - top, SMALLEST)
  let best: T | null = null
  let highest = 0
  // The last ones lie on top, so they win when it is a draw.
  for (const target of targets) {
    const { box } = target
    const across = Math.min(x + width / 2, box.left + box.width) - Math.max(x - width / 2, box.left)
    const down = Math.min(y + height / 2, box.top + box.height) - Math.max(y - height / 2, box.top)
    if (across <= 0 || down <= 0) continue
    const shared = across * down
    const size = box.width * box.height
    if (shared < size * 0.5 && shared < width * height * 0.8) continue
    const alike = shared / (size + width * height - shared)
    if (alike >= highest) [best, highest] = [target, alike]
  }
  return best
}
