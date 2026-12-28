import { describe, expect, it } from 'vitest'
import type { InkPoint } from '../ink/stroke'
import { distance, type Point } from './geometry'
import { BOX, handDrawn, lines, oval, STAR, TRIANGLE } from './handDrawn'
import { readShape } from './readShape'

const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const cornersOf = (outline: Point[], seed: number, wobble = 1) =>
  readShape(handDrawn(outline, wobble, seed))?.corners.length

describe('corners', () => {
  it.each(seeds)('finds none on ovals (hand %i)', (seed) => {
    expect(cornersOf(oval(100, 100), seed)).toBe(0)
    expect(cornersOf(oval(100, 50), seed)).toBe(0)
    expect(cornersOf(oval(120, 45, 0.1, 1.12, 0.4), seed)).toBe(0)
  })

  it.each(seeds)('finds them on boxes, triangles and stars (hand %i)', (seed) => {
    expect(cornersOf(lines(BOX), seed)).toBe(4)
    expect(cornersOf(lines(TRIANGLE), seed)).toBe(3)
    expect(cornersOf(lines(STAR), seed)).toBe(10)
  })

  it('does not depend on drawing speed', () => {
    expect(cornersOf(lines(BOX, 1), 3, 0.5)).toBe(4)
    expect(cornersOf(lines(BOX, 14), 3)).toBe(4)
  })

  it('does not depend on how big the shape is', () => {
    const scaled = (by: number) => lines(BOX.map(([x, y]): Point => [x * by, y * by]))
    expect(cornersOf(scaled(0.3), 3, 0.4)).toBe(4)
    expect(cornersOf(scaled(4), 3)).toBe(4)
  })

  it('finds the bend in a tick', () => {
    expect(cornersOf(lines([[20, 80], [60, 130], [170, 20]]), 3)).toBe(1)
  })
})

describe('closing', () => {
  it('joins ends that nearly meet', () => {
    expect(readShape(handDrawn(oval(100, 60, 0, 0.97)))?.closed).toBe(true)
  })

  it('leaves a C, a tick and a line open', () => {
    expect(readShape(handDrawn(oval(80, 90, 0.12, 0.88)))?.closed).toBe(false)
    expect(readShape(handDrawn(lines([[20, 80], [60, 130], [170, 20]])))?.closed).toBe(false)
    expect(readShape(handDrawn(lines([[20, 80], [260, 90]])))?.closed).toBe(false)
  })

  it('trims the ends when they cross', () => {
    // The box starts 14 above its corner and ends 14 to the left of it.
    const crossed: Point[] = [[30, 16], [30, 130], [230, 130], [230, 30], [16, 30]]
    const shape = readShape(handDrawn(lines(crossed), 0.4))
    expect(shape?.closed).toBe(true)
    expect(Math.min(...shape!.points.map((p) => p[0]))).toBeGreaterThan(26)
    expect(Math.min(...shape!.points.map((p) => p[1]))).toBeGreaterThan(26)
  })

  it('has no jump where the ends meet', () => {
    const { points } = readShape(handDrawn(oval(100, 60, 0, 1.08)))!
    const steps = points.map((p, i) => distance(p, points[(i + 1) % points.length]))
    expect(Math.max(...steps)).toBeLessThan(4)
  })
})

it('ignores taps and tiny marks', () => {
  const mark: InkPoint[] = [[10, 10, 0.5], [12, 11, 0.5]]
  expect(readShape([])).toBeNull()
  expect(readShape([[10, 10, 0.5]])).toBeNull()
  expect(readShape(mark)).toBeNull()
})
