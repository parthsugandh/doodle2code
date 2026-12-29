import { expect, it } from 'vitest'
import { wayDown } from './wayDown'

const END = 2000
const walk = (...stops: number[]) => {
  const isDown = wayDown()
  return stops.map((y) => isDown(y, END))
}

it('makes room on the way down, and comes back on the way up', () => {
  expect(walk(0, 60, 120, 400, 380, 200)).toEqual([false, false, true, true, false, false])
})

it('always shows near the top', () => {
  expect(walk(0, 40, 79)).toEqual([false, false, false])
  expect(walk(500, 60)).toEqual([true, false])
})

it('does not mind a trembling finger', () => {
  expect(walk(500, 495, 502, 490, 500)).toEqual([true, true, true, true, true])
  expect(walk(500, 400, 405, 398, 410)).toEqual([true, false, false, false, false])
})

it('stays away when Safari bounces at the end', () => {
  expect(walk(1900, 2000, 2080, 2030, 2000)).toEqual([true, true, true, true, true])
  expect(walk(0, -60, 0)).toEqual([false, false, false])
})

it('does not take zooming for scrolling', () => {
  const isDown = wayDown()
  expect([isDown(120, END, true), isDown(300, END, true), isDown(300, END)]).toEqual([false, false, false])
  expect(isDown(330, END)).toBe(true)
  expect(isDown(400, END, true)).toBe(false) // zooming brings it back
})
