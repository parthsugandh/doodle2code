import { describe, expect, it } from 'vitest'
import type { Point } from '../shape/geometry'
import { circleAround, resizeRoute, routeOf, routeText } from './routes'

const ring = (r: number, turn = Math.PI * 2): Point[] =>
  Array.from({ length: 80 }, (_, i) => [300 + r * Math.cos((i / 79) * turn), 300 + r * Math.sin((i / 79) * turn)])

/** An infinity sign. */
const infinity: Point[] = Array.from({ length: 120 }, (_, i) => {
  const a = (i / 119) * Math.PI * 2
  return [300 + 150 * Math.sin(a), 300 + 70 * Math.sin(2 * a)]
})

describe('a path you draw', () => {
  it('goes round and round when its ends meet, and ends where it starts', () => {
    for (const line of [ring(100), infinity]) {
      const { route } = routeOf(line, [300, 300])!
      expect(route.loops).toBe(true)
      expect(route.points[0]).toEqual([0, 0])
      expect(route.points.at(-1)).toEqual([0, 0])
    }
  })

  it('keeps the shape of what you drew', () => {
    const { route } = routeOf(infinity, [300, 300])!
    const wide = Math.max(...route.points.map(([x]) => x)) - Math.min(...route.points.map(([x]) => x))
    const tall = Math.max(...route.points.map(([, y]) => y)) - Math.min(...route.points.map(([, y]) => y))
    expect(wide).toBeGreaterThan(280)
    expect(wide).toBeLessThan(305)
    expect(tall).toBeGreaterThan(125)
  })

  it('goes back and forth on an open line, from the end that is closest', () => {
    const made = routeOf([[100, 100], [200, 110], [400, 100]], [420, 100])!
    expect(made.route.loops).toBe(false)
    expect(made.start[0]).toBeGreaterThan(380)
  })

  it('starts as close as it can to where the thing was', () => {
    const { start } = routeOf(ring(100), [300, 180])!
    expect(start[0]).toBeGreaterThan(285)
    expect(start[0]).toBeLessThan(315)
    expect(start[1]).toBeLessThan(205)
  })

  it('is nothing when you only tap', () => {
    expect(routeOf([[10, 10], [12, 11]], [0, 0])).toBeNull()
  })

  it('has few points, however long you draw', () => {
    const long: Point[] = Array.from({ length: 900 }, (_, i) => [i, 200 + 150 * Math.sin(i / 20)])
    expect(routeOf(long, [0, 200])!.route.points.length).toBeLessThan(100)
  })
})

it('a circle around a spot stays just as far from it', () => {
  const { points } = circleAround([500, 300], [500, 100])
  for (const [x, y] of points) expect(Math.hypot(x, y - 200)).toBeCloseTo(200, 0)
  expect(points.at(-1)).toEqual([0, 0])
})

it('says a path in words, and a fast one takes less time', () => {
  const route = circleAround([0, 0], [100, 0], 'slow')
  const time = (text: string) => Number(text.split(' ')[1])
  expect(routeText(route)).toMatch(/^loop \d+ 0,0 /)
  expect(time(routeText({ ...route, pace: 'fast' }))).toBeLessThan(time(routeText(route)))
  expect(resizeRoute(route, 0.5).points[24][0]).toBeCloseTo(-100, 0)
})
