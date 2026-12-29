import { describe, expect, it } from 'vitest'
import { cornerFor, edgeFor, restingPlace, sizeAt, spotAt, zoomPlace, type Spot } from './dock'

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

  it('keeps the zoom at the corner of the slide, clear of the tools and on the screen', () => {
    const spots: Spot[] = ['top', 'bottom', 'left', 'right', 'top-left', 'bottom-left', 'bottom-right']
    for (const [width, height] of [[1440, 800], [1180, 750], [1024, 690], [820, 1100], [744, 1060], [390, 760]])
      for (const spot of spots)
        for (const few of [true, false])
          for (let share = 0.4; share <= 1; share += 0.05) {
            const wide = (width - 48) * share
            const slide = { right: (width + wide) / 2, bottom: 80 + wide * 0.7 }
            const { left, top } = zoomPlace(slide, spot, { width, height }, few)
            const size = sizeAt(spot, { width, height }, false, few)
            const [x, y] = restingPlace(spot, { width, height })
            const apart = Math.abs(left + 64 - x) >= (128 + size.width) / 2 + 7
            const above = Math.abs(top + 20 - y) >= (40 + size.height) / 2 + 7
            const where = `${spot} on ${width}, ${share}`
            expect(apart || above, where).toBe(true)
            expect(left >= 0 && left + 128 <= width && top >= 0 && top + 40 <= height, where).toBe(true)
          }
    expect(zoomPlace({ right: 800, bottom: 500 }, 'bottom', { width: 1180, height: 750 }, false)).toEqual({ left: 672, top: 514 })
  })
})
