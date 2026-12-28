import { describe, expect, it } from 'vitest'
import type { Point } from './geometry'
import { BOX, handDrawn, lines, oval, STAR, TRIANGLE } from './handDrawn'
import { perfectShape } from './perfectShape'
import { readShape } from './readShape'

const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const perfect = (outline: Point[], seed = 7) =>
  perfectShape(readShape(handDrawn(outline, 1, seed))!)

const turned = (outline: Point[], angle: number) =>
  outline.map(([x, y]): Point => [
    300 + x * Math.cos(angle) - y * Math.sin(angle),
    100 + x * Math.sin(angle) + y * Math.cos(angle),
  ])

describe('perfectShape', () => {
  it.each(seeds)('names each shape (hand %i)', (seed) => {
    expect(perfect(oval(90, 90), seed)?.name).toBe('circle')
    expect(perfect(oval(110, 60), seed)?.name).toBe('oval')
    expect(perfect(lines(BOX), seed)?.name).toBe('rectangle')
    expect(perfect(lines(turned(BOX, 0.5)), seed)?.name).toBe('rectangle')
    expect(perfect(lines([[0, 0], [120, 0], [120, 120], [0, 120], [0, 0]]), seed)?.name).toBe('square')
    expect(perfect(lines(TRIANGLE), seed)?.name).toBe('triangle')
    expect(perfect(lines([[20, 40], [240, 120]]), seed)?.name).toBe('line')
  })

  it.each(seeds)('has nothing to offer for a heart or a C (hand %i)', (seed) => {
    const heart = Array.from({ length: 160 }, (_, i): Point => {
      const t = (i / 159) * 2 * Math.PI
      return [
        200 + 6 * 16 * Math.sin(t) ** 3,
        200 - 6 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
      ]
    })
    expect(perfect(lines(STAR), seed)?.name).toBe('straight sides')
    expect(perfect(heart, seed)).toBeNull()
    expect(perfect(oval(80, 90, 0.12, 0.88), seed)).toBeNull()
  })

  it('keeps the size and place', () => {
    const n = numbers(perfect(lines(BOX))!.path)
    const xs = n.filter((_, i) => i % 2 === 0)
    const ys = n.filter((_, i) => i % 2 === 1)
    expect(Math.abs(Math.min(...xs) - 30)).toBeLessThan(4)
    expect(Math.abs(Math.max(...xs) - 230)).toBeLessThan(4)
    expect(Math.abs(Math.min(...ys) - 30)).toBeLessThan(4)
    expect(Math.abs(Math.max(...ys) - 130)).toBeLessThan(4)
  })

  it('straightens a slight tilt and keeps a clear one', () => {
    const tiltOf = (path: string) => {
      const [x1, y1, x2, y2] = numbers(path)
      const degrees = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI
      return ((degrees % 90) + 90) % 90
    }
    expect(tiltOf(perfect(lines(turned(BOX, 0.06)))!.path)).toBeCloseTo(0, 5)
    expect(Math.abs(tiltOf(perfect(lines(turned(BOX, 0.5)))!.path) - 28.6)).toBeLessThan(3)
  })

  it('levels a nearly level line', () => {
    const [, y1, , y2] = numbers(perfect(lines([[20, 80], [260, 88]]))!.path)
    expect(y1).toBe(y2)
  })
})

function numbers(path: string) {
  return [...path.matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]))
}
