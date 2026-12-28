import { expect, test } from 'vitest'
import { faceOfWords, FONTS, fontStyle, isBold, nextSize, type FontName } from './fonts'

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

test('bold shows and does what you expect, also for fonts that start out bold', () => {
  expect(isBold({ font: 'heading' })).toBe(false)
  expect(isBold({ font: 'heading', face: 'inter' })).toBe(true)
  expect(fontStyle({ font: 'heading', face: 'inter', bold: false }).fontWeight).toBe(400)
  expect(fontStyle({ font: 'body', bold: true }).fontWeight).toBe(700)
  expect(fontStyle({ font: 'heading', face: 'syne', bold: true }).fontWeight).toBe(800)
})

test('underline and strikethrough go together', () => {
  expect(fontStyle({ font: 'body', underline: true, strike: true }).textDecorationLine).toBe('underline line-through')
  expect(fontStyle({ font: 'body' })).not.toHaveProperty('textDecorationLine')
})

test('sizes go up and down in steps, and stop at the ends', () => {
  expect([nextSize(64, true), nextSize(64, false), nextSize(50, true)]).toEqual([72, 56, 56])
  expect([nextSize(300, true), nextSize(8, false)]).toEqual([300, 8])
})
