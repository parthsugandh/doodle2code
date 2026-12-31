import { describe, expect, it } from 'vitest'
import { closerBy, CLOSEST, moved, WHOLE } from './closer'

const SIZE = { width: 400, height: 200 }

describe('moved', () => {
  it('keeps what is under your fingers under them', () => {
    const view = moved(WHOLE, [100, 50], [100, 50], 2, SIZE)
    expect(view).toEqual({ zoom: 2, x: -100, y: -50 })
    // The spot that was at 100, 50 is still there.
    expect([view.x + 100 * 2, view.y + 50 * 2]).toEqual([100, 50])
    expect(moved(view, [100, 50], [80, 45], 1, SIZE)).toEqual({ zoom: 2, x: -120, y: -55 })
  })

  it('never gets smaller than whole, and is in its own place then', () => {
    const close = moved(WHOLE, [390, 190], [390, 190], 4, SIZE)
    expect(moved(close, [10, 10], [60, 60], 0.01, SIZE)).toEqual(WHOLE)
  })

  it('never leaves its room', () => {
    const close = moved(WHOLE, [0, 0], [0, 0], 3, SIZE)
    expect(moved(close, [0, 0], [500, 500], 1, SIZE)).toMatchObject({ x: 0, y: 0 })
    expect(moved(close, [0, 0], [-5000, -5000], 1, SIZE)).toMatchObject({ x: -800, y: -400 })
  })

  it('stops somewhere', () => {
    expect(moved(WHOLE, [0, 0], [0, 0], 1000, SIZE).zoom).toBe(CLOSEST)
  })
})

describe('closerBy', () => {
  it('goes to the next step, also from in between', () => {
    expect(closerBy(1, 1)).toBe(1.5)
    expect(closerBy(2.4, 1)).toBe(3)
    expect(closerBy(2.4, -1)).toBe(2)
    expect(closerBy(1, -1)).toBe(1)
    expect(closerBy(CLOSEST, 1)).toBe(CLOSEST)
  })
})
