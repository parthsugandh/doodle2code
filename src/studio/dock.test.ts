import { describe, expect, it } from 'vitest'
import { cornerFor, edgeFor, restingPlace, sizeAt, spotAt, type Spot } from './dock'

describe('where the tools land', () => {
  const at = (x: number, y: number) => spotAt(x, y, 1000, 800)

  it('shrinks in the corners', () => {
    expect(at(50, 50)).toBe('top-left')
    expect(at(950, 760)).toBe('bottom-right')
  })

  it('opens along the nearest edge anywhere else', () => {
    expect(at(60, 400)).toBe('left')
    expect(at(940, 400)).toBe('right')
    expect(at(500, 60)).toBe('top')
    expect(at(520, 700)).toBe('bottom')
  })

  it('shrinks to a corner on the side where it was, and opens again', () => {
    expect(cornerFor('left')).toBe('bottom-left')
    expect(cornerFor('top')).toBe('top-right')
    expect(edgeFor('top-left')).toBe('top')
  })

  it('always fits on the screen, on any iPad and either way up', () => {
    const spots: Spot[] = ['top', 'bottom', 'left', 'right', 'top-left', 'bottom-right']
    for (const [width, height] of [[1180, 750], [744, 1060], [1133, 660], [1366, 950]]) {
      for (const spot of spots) {
        const size = sizeAt(spot, { width, height }, false)
        const [x, y] = restingPlace(spot, { width, height })
        expect(x - size.width / 2).toBeGreaterThanOrEqual(12)
        expect(x + size.width / 2).toBeLessThanOrEqual(width - 12)
        expect(y - size.height / 2).toBeGreaterThanOrEqual(76)
        expect(y + size.height / 2).toBeLessThanOrEqual(height - 12)
      }
    }
  })
})
