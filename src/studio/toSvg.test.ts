import { expect, it } from 'vitest'
import { around } from './toSvg'

const whole = { left: 0, top: 0, width: 400, height: 200 }
/** 100 by 50 spots, half as many as the real picture has, with something from 40 to 60 and 20 to 30. */
const spots = (alike: number[], other: number[]) =>
  new Uint8ClampedArray(Array.from({ length: 5000 }, (_, i) => (i % 100 >= 40 && i % 100 < 60 && i >= 2000 && i < 3000 ? other : alike)).flat())

it('finds the logo on a large sheet of paper', () => {
  const part = around(spots([250, 250, 248, 255], [200, 20, 20, 255]), 100, 50, 0.25, whole)
  expect(part.left).toBeGreaterThan(135)
  expect(part.left).toBeLessThan(160)
  expect(part.left + part.width).toBeGreaterThan(240)
  expect(part.left + part.width).toBeLessThan(265)
  expect(part.top).toBeLessThan(80)
  expect(part.top + part.height).toBeGreaterThan(120)
})

it('takes the whole picture when all of it is alike', () => {
  expect(around(spots([9, 9, 9, 255], [9, 9, 9, 255]), 100, 50, 0.25, whole)).toBe(whole)
})
