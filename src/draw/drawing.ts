import { strokeToPath, type InkPoint } from '../ink/stroke'

export type StrokeStyle = {
  color: string
  size: number // width at medium pressure, in page units
  thinning: number // how much pressure changes the width
}

export type DrawnStroke = StrokeStyle & {
  id: number
  points: InkPoint[]
  path: string
}

let lastId = 0

export function createStroke(points: InkPoint[], style: StrokeStyle): DrawnStroke {
  const { color, size, thinning } = style
  lastId += 1
  return { id: lastId, points, color, size, thinning, path: strokeToPath(points, size, thinning) }
}
