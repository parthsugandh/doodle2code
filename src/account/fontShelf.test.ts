import { describe, expect, it, vi } from 'vitest'

vi.mock('./cloud', () => ({ cloud: {} }))
const { compareFonts } = await import('./fontShelf')
const { fileOf, keyOfFile } = await import('./fontFile')
const { isFull, isThere } = await import('./shelf')

const set = (letters: string) => new Set(letters)

describe('fonts in your account', () => {
  it('can have any name', () => {
    for (const key of ['Inter|400|normal', 'हिन्दी Ünï?/|700|italic', '字体|100 900|normal']) {
      expect(fileOf(key)).toMatch(/^[\w-]+$/)
      expect(keyOfFile(fileOf(key))).toBe(key)
    }
  })

  it('go both ways, and stay away once you took them away', () => {
    // a is new here, b is new there, c was deleted there, d was deleted here, e is in both.
    expect(compareFonts(set('ace'), set('bde'), set('cde'))).toEqual({
      send: ['a'],
      fetch: ['b'],
      dropHere: ['c'],
      dropThere: ['d'],
    })
  })
})

it('knows a full account from a picture that is there already', () => {
  expect(isFull({ statusCode: '403', message: 'new row violates row-level security policy' })).toBe(true)
  expect(isThere({ statusCode: '409', message: 'The resource already exists' })).toBe(true)
  expect(isFull({ message: 'Failed to fetch' }) || isThere({ message: 'Failed to fetch' })).toBe(false)
})
