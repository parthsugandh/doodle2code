import { describe, expect, it } from 'vitest'
import { restingEdge, valueAt, wave } from './thickness'

describe('the thickness slider', () => {
  it('goes from the thinnest to the thickest and no further', () => {
    expect(valueAt(0, 2, 24)).toBe(2)
    expect(valueAt(0.5, 2, 24)).toBe(13)
    expect(valueAt(1.4, 2, 24)).toBe(24)
    expect(valueAt(-1, 2, 24)).toBe(2)
  })

  it('opens its bubble away from the edge the tools are at', () => {
    const box = { left: 20, right: 64, top: 300, bottom: 420, width: 44, height: 120 }
    const screen = { width: 1000, height: 800 }
    expect(restingEdge(box, true, screen)).toBe('left')
    expect(restingEdge(box, false, screen)).toBe('top')
  })

  it('draws a closed shape for the rail and an open line for the bubble', () => {
    expect(wave(128, 40)).toMatch(/Z$/)
    expect(wave(128, 40, true)).not.toMatch(/Z$/)
  })
})
