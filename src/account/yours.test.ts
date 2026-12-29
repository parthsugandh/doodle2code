import { plain } from '../studio/saveFile'
import { expect, it, vi } from 'vitest'

vi.mock('./cloud', () => ({ cloud: {} }))
const { fontEnding } = await import('./yours')

it('makes names that are safe for files', () => {
  expect(plain('Shop: a/b "new"')).toBe('Shop  a b  new')
  expect(plain('Café')).toBe('Café')
  expect(plain('///')).toBe('My website')
})

it('knows fonts by how they begin', () => {
  const start = (text: string) => new TextEncoder().encode(text)
  expect(fontEnding(start('OTTO'))).toBe('.otf')
  expect(fontEnding(start('wOF2'))).toBe('.woff2')
  expect(fontEnding(new Uint8Array([0, 1, 0, 0]))).toBe('.ttf')
})
