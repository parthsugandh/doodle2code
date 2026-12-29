import { expect, it } from 'vitest'
import { initialOf } from './initial'

it('takes the first letter of your name, or else of your email address', () => {
  expect(initialOf('sam Example', 'jo@example.com')).toBe('S')
  expect(initialOf(undefined, 'jo@example.com')).toBe('J')
  expect(initialOf('  ', 'jo@example.com')).toBe('J')
  expect(initialOf('अमित', 'a@example.com')).toBe('अ')
  expect(initialOf('', '_kim@example.com')).toBe('K')
})
