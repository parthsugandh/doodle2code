import { expect, it } from 'vitest'
import { momentOf } from './moment'

const now = new Date(2026, 11, 31, 9, 0)
const at = (...date: [number, number, number, number, number]) => momentOf(new Date(...date).toISOString(), now)

it('says when it was the way you would', () => {
  expect(at(2026, 11, 31, 8, 5)).toBe('Today, 8:05 AM')
  expect(at(2026, 11, 30, 23, 59)).toBe('Yesterday, 11:59 PM')
  expect(at(2026, 11, 28, 12, 0)).toBe('Monday, 12:00 PM')
  expect(at(2026, 11, 24, 12, 0)).toBe('December 24, 12:00 PM')
})

it('does not get confused by a clock that is a little behind', () => {
  expect(at(2027, 0, 1, 0, 1)).toBe('Today, 12:01 AM')
})
