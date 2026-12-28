import { describe, expect, it } from 'vitest'
import { strokeToPath, type InkPoint } from './stroke'

/** How tall a path is, from its lowest to its highest point. */
function heightOf(path: string) {
  const ys = [...path.matchAll(/-?[\d.]+,(-?[\d.]+)/g)].map((m) => Number(m[1]))
  return Math.max(...ys) - Math.min(...ys)
}

function flatLine(pressure: number): InkPoint[] {
  return Array.from({ length: 20 }, (_, i) => [i * 10, 50, pressure])
}

describe('strokeToPath', () => {
  it('gives an empty path for no points', () => {
    expect(strokeToPath([])).toBe('')
  })

  it('turns a single tap into a closed dot', () => {
    const path = strokeToPath([[10, 10, 0.5]])
    expect(path).toMatch(/^M.*Z$/)
    expect(heightOf(path)).toBeGreaterThan(1)
  })

  it('makes that dot round', () => {
    const path = strokeToPath([[10, 10, 0.5]])
    const edge = [...path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)]
    const radii = edge.map((m) => Math.hypot(Number(m[1]) - 10, Number(m[2]) - 10))
    expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(0.3)
  })

  it('draws a wider line when the Pencil presses harder', () => {
    const light = heightOf(strokeToPath(flatLine(0.1)))
    const hard = heightOf(strokeToPath(flatLine(0.9)))
    expect(hard).toBeGreaterThan(light * 1.5)
  })

  it('follows the chosen thickness', () => {
    const thin = heightOf(strokeToPath(flatLine(0.5), 4))
    const thick = heightOf(strokeToPath(flatLine(0.5), 12))
    expect(thin).toBeCloseTo(4, 0)
    expect(thick).toBeCloseTo(12, 0)
  })

  it('reaches the Pencil tip, even in a fast stroke', () => {
    const fast: InkPoint[] = Array.from({ length: 10 }, (_, i) => [i * 20, 50, 0.5])
    const xs = [...strokeToPath(fast).matchAll(/(-?[\d.]+),/g)].map((m) => Number(m[1]))
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(180)
  })

  it('copes with the Pencil resting on one spot', () => {
    const path = strokeToPath([[5, 5, 0.5], [5, 5, 0.5], [5, 5, 0]])
    expect(path).not.toBe('')
    expect(path).not.toContain('NaN')
  })
})
