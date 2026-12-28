import { describe, expect, it } from 'vitest'
import { cornerFor, edgeFor, spotAt } from './dock'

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
})
