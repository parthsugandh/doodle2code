import { describe, expect, it } from 'vitest'
import type { InkPoint } from '../ink/stroke'
import { erase } from './erase'
import { createStroke } from './drawing'

const pen = { color: '#000000', size: 4, thinning: 0 }
const line = createStroke([[0, 0, 0.5], [100, 0, 0.5]], pen)

describe('erase', () => {
  it('cuts a gap exactly as wide as the eraser', () => {
    const left = erase([line], [50, 0], [50, 0], 10)
    expect(left).toHaveLength(2)
    // The line is 4 wide with round ends, so its middle stops 2 before the eraser's edge.
    expect(left[0].points.at(-1)![0]).toBeCloseTo(38, 0)
    expect(left[1].points[0][0]).toBeCloseTo(62, 0)
  })

  it('erases everything between two positions, however fast it moved', () => {
    const left = erase([line], [30, -5], [70, 5], 5)
    expect(left[0].points.at(-1)![0]).toBeLessThan(31)
    expect(left[1].points[0][0]).toBeGreaterThan(69)
  })

  it('returns the very same list when it touches nothing', () => {
    const strokes = [line]
    expect(erase(strokes, [50, 40], [80, 40], 10)).toBe(strokes)
  })

  it('leaves other strokes untouched', () => {
    const other = createStroke([[0, 80, 0.5], [100, 80, 0.5]], pen)
    expect(erase([line, other], [50, 0], [50, 0], 10)[2]).toBe(other)
  })

  it('shortens a line when it rubs an end', () => {
    const left = erase([line], [0, 0], [0, 0], 10)
    expect(left).toHaveLength(1)
    expect(left[0].points.at(-1)![0]).toBe(100)
  })

  it('removes dots and whole strokes', () => {
    const dot = createStroke([[50, 0, 0.5]], pen)
    expect(erase([dot], [48, 0], [48, 0], 10)).toEqual([])
    expect(erase([line], [-10, 0], [110, 0], 10)).toEqual([])
    expect(erase([line], [50, 0], [50, 0], 10, true)).toEqual([])
  })

  it('keeps the colour, and the pressure where it cut', () => {
    const points: InkPoint[] = [[0, 0, 0], [100, 0, 1]]
    const [first] = erase([createStroke(points, pen)], [50, 0], [50, 0], 10)
    expect(first.color).toBe('#000000')
    expect(first.points.at(-1)![2]).toBeCloseTo(0.38, 1)
  })
})
