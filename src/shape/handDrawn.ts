import type { InkPoint } from '../ink/stroke'
import type { Point } from './geometry'

/** Test helper: draws shapes the way a slightly shaky hand would. */
export function handDrawn(outline: Point[], wobble = 1, seed = 7): InkPoint[] {
  let state = seed
  const random = () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647 - 0.5
  }
  // Each wobble depends on the last one, as a hand's does. That makes gentle waves
  // instead of static.
  let dx = 0
  let dy = 0
  return outline.map(([x, y]) => {
    dx = dx * 0.85 + random() * wobble
    dy = dy * 0.85 + random() * wobble
    return [x + dx, y + dy, 0.5]
  })
}

/** Straight lines through the given places. */
export function lines(places: Point[], step = 3): Point[] {
  const points: Point[] = []
  for (let i = 0; i + 1 < places.length; i++) {
    const [x1, y1] = places[i]
    const [x2, y2] = places[i + 1]
    const count = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / step)
    for (let k = 0; k < count; k++) {
      points.push([x1 + ((x2 - x1) * k) / count, y1 + ((y2 - y1) * k) / count])
    }
  }
  points.push(places[places.length - 1])
  return points
}

/** Part of an oval, in turns: 0 to 1 is all the way round. */
export function oval(rx: number, ry: number, from = 0, to = 1, tilt = 0): Point[] {
  const count = 150
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = (from + ((to - from) * i) / count) * 2 * Math.PI
    const x = rx * Math.cos(angle)
    const y = ry * Math.sin(angle)
    return [
      200 + x * Math.cos(tilt) - y * Math.sin(tilt),
      200 + x * Math.sin(tilt) + y * Math.cos(tilt),
    ]
  })
}

export const BOX: Point[] = [[30, 30], [230, 30], [230, 130], [30, 130], [30, 30]]
export const TRIANGLE: Point[] = [[130, 20], [230, 190], [30, 190], [130, 20]]
export const STAR: Point[] = Array.from({ length: 11 }, (_, i) => {
  const angle = (i / 10) * 2 * Math.PI - Math.PI / 2
  const reach = i % 2 === 0 ? 100 : 42
  return [150 + reach * Math.cos(angle), 150 + reach * Math.sin(angle)]
})
