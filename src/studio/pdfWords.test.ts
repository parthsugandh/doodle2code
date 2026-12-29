import { describe, expect, it } from 'vitest'
import { likeFont, linesOf, paragraphsOf, readable, type Piece } from './pdfWords'

const piece = (text: string, left: number, baseline: number, more: Partial<Piece> = {}): Piece => ({
  text, left, right: left + text.length * 10, baseline, size: 20, font: 'f1', ...more,
})

describe('the words of a PDF', () => {
  it('puts pieces back together to lines', () => {
    const lines = linesOf([piece('Plants', 100, 50), piece(' ', 160, 50), piece('for', 166, 50.4), piece('you', 201, 50), piece('Menu', 700, 50)])
    expect(lines.map((l) => l.text)).toEqual(['Plants for you', 'Menu'])
    expect(lines[0]).toMatchObject({ left: 100, right: 231 })
  })

  it('goes by most of the letters when a few are bold', () => {
    expect(linesOf([piece('So', 0, 50, { font: 'bold' }), piece('many flowers', 26, 50)])[0].font).toBe('f1')
  })

  it('makes one text of the lines below each other', () => {
    const texts = paragraphsOf([piece('A line of it', 100, 50), piece('and more', 100, 78), piece('Next to it', 500, 78), piece('the end', 100, 106)], 1024)
    expect(texts.map((t) => t.lines)).toEqual([['A line of it', 'and more', 'the end'], ['Next to it']])
  })

  it('keeps a heading apart from its text, and texts with room between them', () => {
    const texts = paragraphsOf([piece('Title', 100, 50, { size: 40 }), piece('Text', 100, 80), piece('Later', 100, 180)], 1024)
    expect(texts).toHaveLength(3)
  })

  it('sees how it is aligned', () => {
    const middle = [piece('A long line here', 432, 50), piece('short', 487, 78)]
    expect(paragraphsOf(middle, 1024)[0].align).toBe('center')
    expect(paragraphsOf([piece('A long line here', 100, 50), piece('short', 210, 78)], 1024)[0].align).toBe('right')
    expect(paragraphsOf([piece('Alone', 487, 50)], 1024)[0].align).toBe('center')
    expect(paragraphsOf([piece('Alone', 100, 50)], 1024)[0].align).toBe('left')
  })

  it('leaves letters without a name in the picture', () => {
    expect(readable('Größe 12 €')).toBe(true)
    expect(readable('\uE001\uE002')).toBe(false)
  })
})

it('finds a font that looks like it', () => {
  expect(likeFont('ABCDEF+Montserrat-Bold', 'sans-serif', [])).toEqual({ face: 'poppins', bold: true })
  expect(likeFont('ABCDEF+OpenSans-Italic', 'sans-serif', [])).toEqual({ face: 'inter', bold: false, italic: true })
  expect(likeFont('ABCDEF+OpenSans-Regular', 'sans-serif', ['Open Sans']).face).toBe('own:Open Sans')
  expect(likeFont('TimesNewRomanPS-BoldMT', 'serif', [])).toEqual({ face: 'baskerville', bold: true })
  expect(likeFont('QQQQQQ+Something', 'serif', []).face).toBe('lora')
  expect(likeFont('', 'monospace', []).face).toBe('mono')
})
