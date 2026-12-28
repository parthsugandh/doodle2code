import { describe, expect, it } from 'vitest'
import { discToSquare, hexToHsv, hsvToHex, parseHex, squareToDisc, lighter } from './color'

describe('colours', () => {
  it.each(['#000000', '#ffffff', '#e4b7ff', '#0f2ef1', '#fff44f', '#12a37b'])(
    'turns %s into hue, saturation and brightness and back',
    (hex) => expect(hsvToHex(hexToHsv(hex))).toBe(hex),
  )

  it('reads codes the way people type them', () => {
    expect(parseHex('E4B7FF')).toBe('#e4b7ff')
    expect(parseHex(' #abc ')).toBe('#aabbcc')
    expect(parseHex('12345')).toBeNull()
    expect(parseHex('purple')).toBeNull()
  })

  it('maps the round picker onto every colour and back', () => {
    for (const [x, y] of [[0, 0], [1, 1], [-1, 1], [0.3, -0.8], [1, 0]]) {
      const [u, v] = squareToDisc(x, y)
      expect(Math.hypot(u, v)).toBeLessThanOrEqual(1.0001)
      const [x2, y2] = discToSquare(u, v)
      expect(x2).toBeCloseTo(x, 4)
      expect(y2).toBeCloseTo(y, 4)
    }
  })
})

it('mixes in white', () => {
  expect(lighter('#000000', 0.5)).toBe('#808080')
  expect(lighter('#0f2ef1', 0)).toBe('#0f2ef1')
  expect(lighter('#0f2ef1', 1)).toBe('#ffffff')
})
