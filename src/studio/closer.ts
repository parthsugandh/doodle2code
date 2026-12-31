import type { Point } from '../shape/geometry'

/** How close you look at something, and how far it moved for that. */
export type View = { x: number; y: number; zoom: number }
type Size = { width: number; height: number }

export const WHOLE: View = { x: 0, y: 0, zoom: 1 }
export const CLOSEST = 12
const STEPS = [1, 1.5, 2, 3, 4, 6, 8, CLOSEST]

/**
 * After your fingers went from one spot to another, and `by` times as far apart. What was under
 * them stays under them. Spots count from the top left corner, where it is at zoom 1.
 */
export function moved(view: View, from: Point, to: Point, by: number, { width, height }: Size): View {
  const zoom = Math.min(CLOSEST, Math.max(1, view.zoom * by))
  const grown = zoom / view.zoom
  // It never leaves the room it takes at zoom 1, so you cannot lose it.
  const within = (start: number, side: number) => Math.min(0, Math.max(side * (1 - zoom), start))
  return {
    zoom,
    x: within(to[0] - (from[0] - view.x) * grown, width),
    y: within(to[1] - (from[1] - view.y) * grown, height),
  }
}

/** To the next step, closer (1) or further away (-1). */
export function closerBy(zoom: number, way: 1 | -1): number {
  const next = way > 0 ? STEPS.find((step) => step > zoom + 0.01) : STEPS.findLast((step) => step < zoom - 0.01)
  return next ?? zoom
}

export const STEPPED = { least: 1, most: CLOSEST, step: closerBy }
