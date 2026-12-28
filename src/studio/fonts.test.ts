import { expect, test } from 'vitest'
import { faceOfWords, FONTS, fontStyle, type FontName } from './fonts'

test('words from before you could pick a font look the same', () => {
  expect(faceOfWords({ font: 'heading' })).toBe('marcellus')
  expect(faceOfWords({ font: 'body' })).toBe('hanken')
  expect(fontStyle({ font: 'heading' }).fontWeight).toBe(400)
})

test('a font you picked stays when a heading becomes a text', () => {
  expect(faceOfWords({ font: 'heading', face: 'syne' })).toBe('syne')
  expect(faceOfWords({ font: 'body', face: 'syne' })).toBe('syne')
})

test('a font that no longer exists falls back to the usual one', () => {
  expect(faceOfWords({ font: 'body', face: 'gone' as FontName })).toBe('hanken')
})

test('every font has a name of its own', () => {
  const names = Object.values(FONTS).map((f) => f.name)
  expect(new Set(names).size).toBe(names.length)
})
