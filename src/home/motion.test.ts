import { expect, test } from 'vitest'
import { clamp, ease, mix, overshoot, scrolled, tileShape, type Point } from './motion'

test('clamp keeps a number between its ends', () => {
  expect([clamp(-2), clamp(0.4), clamp(7), clamp(7, 0, 5)]).toEqual([0, 0.4, 1, 5])
})

test('every movement starts at its start and ends at its end', () => {
  for (const move of [ease, overshoot, (t: number) => mix(0, 1, t)]) {
    expect(move(0)).toBeCloseTo(0)
    expect(move(1)).toBeCloseTo(1)
  }
  expect(ease(0.5)).toBeCloseTo(0.5)
})

test('overshoot goes past the end before it settles', () => {
  expect(Math.max(...Array.from({ length: 20 }, (_, i) => overshoot(i / 20)))).toBeGreaterThan(1.05)
})

test('scrolled runs from 0 to 1 while a section passes', () => {
  expect(scrolled(300, 3000, 1000)).toBe(0) // not there yet
  expect(scrolled(-1000, 3000, 1000)).toBe(0.5)
  expect(scrolled(-2600, 3000, 1000)).toBe(1) // leaving
  expect(scrolled(-10, 800, 1000)).toBe(0) // shorter than the screen
})

test('a drawn line fills its tile, whatever its size or place', () => {
  const circle = (x: number, y: number, r: number) =>
    Array.from({ length: 60 }, (_, i): Point => [x + r * Math.cos(i / 9.5), y + r * Math.sin(i / 9.5)])
  const numbers = (path: string) => path.match(/-?[\d.]+/g)!.map(Number)
  const small = tileShape(circle(40, 40, 12))
  const large = tileShape(circle(700, 300, 200))
  expect(small).toMatch(/^M.*Z$/)
  for (const path of [small, large]) {
    expect(Math.min(...numbers(path))).toBeGreaterThanOrEqual(3)
    expect(Math.max(...numbers(path))).toBeLessThanOrEqual(97)
  }
  expect(small).toBe(large)
})

test('a straight or tiny line does not break the tile', () => {
  for (const line of [
    [[5, 5]],
    [
      [0, 9],
      [80, 9],
    ],
  ] as Point[][])
    expect(tileShape(line)).not.toContain('NaN')
})
