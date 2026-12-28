import { strokeToPath, type InkPoint } from '../ink/stroke'
import { pointsAlong } from '../shape/flatten'
import type { ShapeInfo } from './shapes'

export type StrokeStyle = {
  color: string
  size: number // width at medium pressure, in page units
  thinning: number // how much pressure changes the width
}

export type DrawnStroke = StrokeStyle & {
  id: number
  points: InkPoint[]
  path: string
  /** Pen strokes are filled outlines. Lines have an even width, so their path is the middle. */
  isLine: boolean
  shape?: ShapeInfo // only while it is a whole shape; erasing part of it leaves plain lines
}

let lastId = 0

/** After opening saved work: new strokes must not get a number that is already taken. */
export function strokeIdsAfter(id: number) {
  lastId = Math.max(lastId, id)
}

export function createStroke(points: InkPoint[], style: StrokeStyle): DrawnStroke {
  const { color, size, thinning } = style
  lastId += 1
  const path = strokeToPath(points, size, thinning)
  return { id: lastId, points, color, size, thinning, path, isLine: false }
}

export function createLine(path: string, { color, size }: StrokeStyle): DrawnStroke {
  lastId += 1
  return { id: lastId, points: pointsAlong(path), color, size, thinning: 0, path, isLine: true }
}
