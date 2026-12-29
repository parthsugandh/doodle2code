import { describe, expect, it } from 'vitest'
import { cornerFor, edgeFor, makeRoom, restingPlace, sizeAt, spotAt, stripAt, stripLength, stripOn, stripPlace, type Edge, type Spot } from './dock'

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

describe('where your slides land', () => {
  const ipad = { width: 1180, height: 820 }

  it('lies along the closest side, and on a phone only at the top', () => {
    expect(stripAt(40, 400, ipad)).toBe('left')
    expect(stripAt(1100, 300, ipad)).toBe('right')
    expect(stripAt(600, 700, ipad)).toBe('bottom')
    expect(stripAt(20, 800, { width: 390, height: 844 })).toBe('top')
    expect(stripOn('bottom', 390)).toBe('top')
    expect(stripOn('bottom', 760)).toBe('bottom') // the same phone on its side
  })

  it('goes to the other side of the tools', () => {
    expect(makeRoom('bottom', 'bottom', 'strip')).toEqual({ spot: 'top', strip: 'bottom' })
    expect(makeRoom('bottom', 'bottom', 'strip', true)).toEqual({ spot: 'left', strip: 'bottom' })
    expect(makeRoom('left', 'left', 'tools')).toEqual({ spot: 'left', strip: 'right' })
    expect(makeRoom('top', 'top', 'tools')).toEqual({ spot: 'top', strip: 'top' })
  })

  it('never lies on the tools, on a circle of them in a corner, or off the screen', () => {
    const edges: Edge[] = ['top', 'bottom', 'left', 'right']
    const corners: Spot[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']
    for (const [width, height] of [[1180, 750], [744, 1060], [1366, 950]]) {
      const screen = { width, height }
      for (const edge of edges) for (const tools of [...edges, ...corners]) for (const slides of [1, 4, 24]) {
        const { spot, strip } = makeRoom(tools, edge, 'strip', width > height)
        const length = stripLength(slides, strip === 'left' || strip === 'right', slides < 24)
        const row = stripPlace(strip, length, spot, screen)
        const [x, y] = restingPlace(spot, screen)
        const size = sizeAt(spot, screen, false)
        const apart = Math.abs(row.x - x) >= (row.width + size.width) / 2 || Math.abs(row.y - y) >= (row.height + size.height) / 2
        expect(apart, `${edge} with the tools ${spot}, ${slides} slides, ${width}`).toBe(true)
        expect(row.x - row.width / 2).toBeGreaterThanOrEqual(8)
        expect(row.x + row.width / 2).toBeLessThanOrEqual(width - 8)
        expect(row.y - row.height / 2).toBeGreaterThanOrEqual(8)
        expect(row.y + row.height / 2).toBeLessThanOrEqual(height - 10)
      }
    }
  })
})
