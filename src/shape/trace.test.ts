import { describe, expect, it } from 'vitest'
import { trace } from './trace'

type Color = [number, number, number, number?]
const WHITE: Color = [255, 255, 255]
const BLUE: Color = [16, 48, 240]

/** A picture where `at` says the color of every spot. Edges are soft, like on a real one. */
function picture(size: number, at: (x: number, y: number) => Color) {
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const parts = [0.125, 0.375, 0.625, 0.875].flatMap((dy) => [0.125, 0.375, 0.625, 0.875].map((dx) => at(x + dx, y + dy)))
      for (let i = 0; i < 4; i++) data[(y * size + x) * 4 + i] = parts.reduce((sum, color) => sum + (color[i] ?? 255), 0) / 16
    }
  }
  return { data, width: size, height: size }
}

const circle = (color: Color, back: Color) => picture(200, (x, y) => (Math.hypot(x - 100, y - 100) < 70 ? color : back))
const count = (svg: string, what: RegExp) => svg.match(what)?.length ?? 0
const sizeOf = (svg: string) => svg.match(/viewBox="0 0 (\d+) (\d+)"/)!.slice(1).map(Number)

describe('trace', () => {
  it('finds a circle on paper, and leaves the paper out', () => {
    const { cut, paper, plain } = trace(circle(BLUE, WHITE))
    expect(paper).toBe(true)
    expect(plain).toBe(true)
    expect(count(cut!, /<path/g)).toBe(1)
    expect(count(cut!, /L/g)).toBe(0) // only curves
    for (const side of sizeOf(cut!)) expect(Math.abs(side - 140)).toBeLessThanOrEqual(2)
    const [r, g, b] = cut!.match(/fill="#(..)(..)(..)"/)!.slice(1).map((part) => parseInt(part, 16))
    expect(Math.hypot(r - 16, g - 48, b - 240)).toBeLessThan(6)
  })

  it('keeps a colored background unless you do not want it', () => {
    const { whole, cut, paper } = trace(circle(WHITE, BLUE))
    expect(paper).toBe(false)
    expect(sizeOf(whole)).toEqual([200, 200])
    expect(sizeOf(cut!)[0]).toBeLessThan(145)
  })

  it('draws a square with four straight lines', () => {
    const { cut } = trace(picture(200, (x, y) => (Math.max(Math.abs(x - 100), Math.abs(y - 100)) < 60 ? BLUE : WHITE)))
    expect(count(cut!, /C/g)).toBe(0)
    expect(count(cut!, /[ML]/g)).toBeLessThanOrEqual(5)
  })

  it('has nothing to leave out when the background is see-through already', () => {
    expect(trace(circle(BLUE, [0, 0, 0, 0])).cut).toBeNull()
  })

  it('makes one shape of a color that slowly changes', () => {
    const { cut } = trace(picture(200, (x, y) => (Math.hypot(x - 100, y - 100) < 70 ? [x, 60, 255 - x] : WHITE)))
    expect(count(cut!, /<linearGradient/g)).toBe(1)
    expect(count(cut!, /<path/g)).toBe(1)
  })

  it('says when there is nothing on it', () => {
    expect(() => trace(picture(40, () => [0, 0, 0, 0]))).toThrow()
  })
})
