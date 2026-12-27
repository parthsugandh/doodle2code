import { expect, it } from 'vitest'
import { toPagePoint } from './pagePoint'

it('measures from the corner of a scrolled page', () => {
  const shown = { left: 0, top: -200, width: 1000 }
  expect(toPagePoint({ clientX: 50, clientY: 100 }, shown, 1000)).toEqual([50, 300])
})

it('gives the same spot on the page whatever size it is shown at', () => {
  const big = { left: 0, top: 0, width: 1000 }
  const small = { left: 0, top: 0, width: 500 }
  expect(toPagePoint({ clientX: 800, clientY: 400 }, big, 1000)).toEqual([800, 400])
  expect(toPagePoint({ clientX: 400, clientY: 200 }, small, 1000)).toEqual([800, 400])
})
