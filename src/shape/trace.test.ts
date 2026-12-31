import { describe, expect, it } from 'vitest'
import { trace, type Pixels, type Traced } from './trace'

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

const drawn = (pixels: Pixels): Traced => {
  const found = trace(pixels)
  if (found === 'photo') throw new Error('This is no photo')
  return found
}

describe('trace', () => {
  it('finds a circle on paper, and leaves the paper out', () => {
    const { cut, paper } = drawn(circle(BLUE, WHITE))
    expect(paper).toBe(true)
    expect(count(cut!, /<path/g)).toBe(1)
    expect(count(cut!, /L/g)).toBe(0) // only curves
    for (const side of sizeOf(cut!)) expect(Math.abs(side - 140)).toBeLessThanOrEqual(2)
    const [r, g, b] = cut!.match(/fill="#(..)(..)(..)"/)!.slice(1).map((part) => parseInt(part, 16))
    expect(Math.hypot(r - 16, g - 48, b - 240)).toBeLessThan(6)
  })

  it('keeps a colored background unless you do not want it', () => {
    const { whole, cut, paper } = drawn(circle(WHITE, BLUE))
    expect(paper).toBe(false)
    expect(sizeOf(whole)).toEqual([200, 200])
    expect(sizeOf(cut!)[0]).toBeLessThan(145)
  })

  it('draws a square with four straight lines', () => {
    const { cut } = drawn(picture(200, (x, y) => (Math.max(Math.abs(x - 100), Math.abs(y - 100)) < 60 ? BLUE : WHITE)))
    expect(count(cut!, /C/g)).toBe(0)
    expect(count(cut!, /[ML]/g)).toBeLessThanOrEqual(5)
  })

  it('has nothing to leave out when the background is see-through already', () => {
    expect(drawn(circle(BLUE, [0, 0, 0, 0])).cut).toBeNull()
  })

  it('makes one shape of a color that slowly changes', () => {
    const { cut } = drawn(picture(200, (x, y) => (Math.hypot(x - 100, y - 100) < 70 ? [x, 60, 255 - x] : WHITE)))
    expect(count(cut!, /<linearGradient/g)).toBe(1)
    expect(count(cut!, /<path/g)).toBe(1)
  })

  it('keeps cream apart from the white next to it', () => {
    const { cut } = drawn(picture(200, (x, y) => (Math.hypot(x - 100, y - 100) < 50 ? [255, 243, 226] : Math.hypot(x - 100, y - 100) < 70 ? BLUE : WHITE)))
    expect(count(cut!, /<path/g)).toBe(2)
  })

  it('leaves no crumbs of a soft shadow', () => {
    let seed = 1
    const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 12 - 6
    const size = 300
    const data = new Uint8ClampedArray(size * size * 4)
    for (let i = 0; i < size * size; i++) {
      const [x, y, off] = [i % size, Math.floor(i / size), noise()]
      const shadow = 255 - 110 * Math.exp(-(Math.max(0, Math.hypot(x - 150, y - 165) - 90) ** 2) / 400) + off
      const ball = [230 + off, 140 + off, 20 + off, 255]
      data.set(Math.hypot(x - 150, y - 150) < 90 ? ball : [shadow, shadow, shadow, 255], i * 4)
    }
    expect(count(drawn({ data, width: size, height: size }).whole, /M/g)).toBeLessThan(15) // it was 81 before
  })

  it('says when there is nothing on it', () => {
    expect(() => drawn(picture(40, () => [0, 0, 0, 0]))).toThrow()
  })

  it('does not draw a photo', () => {
    const wave = (n: number) => 127 + 127 * Math.sin(n)
    const photo = () => picture(90, (x, y) => [wave(x / 5 + y / 9), wave(y / 4 - x / 11), wave((x * y) / 160)])
    expect(trace(photo())).toBe('photo')
  })

  it('does not draw a photo that is cut out either', () => {
    // Small patches of all kinds of colors, with nothing or paper around them.
    const patch = (x: number, y: number): Color => [(Math.floor(x / 9) * 83) % 256, (Math.floor(y / 9) * 61) % 256, (Math.floor((x + y) / 18) * 97) % 256]
    const inside = (x: number, y: number) => Math.hypot(x - 100, y - 100) < 50
    expect(trace(picture(200, (x, y) => (inside(x, y) ? patch(x, y) : WHITE)))).toBe('photo')
    expect(trace(picture(200, (x, y) => (inside(x, y) ? patch(x, y) : [0, 0, 0, 0])))).toBe('photo')
  })
})
