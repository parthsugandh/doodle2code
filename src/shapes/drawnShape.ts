import type { InkPoint } from '../ink/stroke'
import { perfectShape, type PerfectShape } from '../shape/perfectShape'
import { readShape, type Shape } from '../shape/readShape'

export type DrawnShape = {
  id: number
  points: InkPoint[] // exactly what the Pencil did
  shape: Shape
  perfect: PerfectShape | null // null when no exact shape is close enough
  usePerfect: boolean
}

/** Understands a stroke once, when it is drawn. Returns null for taps and tiny marks. */
export function createDrawnShape(id: number, points: InkPoint[]): DrawnShape | null {
  const shape = readShape(points)
  return shape && { id, points, shape, perfect: perfectShape(shape), usePerfect: false }
}
