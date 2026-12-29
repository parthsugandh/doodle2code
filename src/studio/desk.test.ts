import { expect, it } from 'vitest'
import { firstOnDesk, howMany } from './desk'

it('shows one, two or four slides', () => {
  expect([1.2, 1, 0.99, 0.75, 0.74, 0.5].map(howMany)).toEqual([1, 1, 2, 2, 4, 4])
})

it('keeps the same slides while the open one is among them', () => {
  expect(firstOnDesk(2, 5, 4, 10)).toBe(2)
  expect(firstOnDesk(2, 6, 4, 10)).toBe(3)
  expect(firstOnDesk(2, 1, 4, 10)).toBe(1)
})

it('is always full when there are enough', () => {
  expect(firstOnDesk(9, 9, 4, 10)).toBe(6)
  expect(firstOnDesk(0, 1, 4, 3)).toBe(0)
  expect(firstOnDesk(3, 3, 2, 4)).toBe(2)
})
