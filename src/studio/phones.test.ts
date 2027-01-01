import { describe, expect, it } from 'vitest'
import { BRANDS, fitPhone, phoneCalled, USUAL } from './phones'

const phones = BRANDS.flatMap((brand) => brand.phones)

describe('phones', () => {
  it('knows every phone in the list, each only once', () => {
    expect(phones.every(Boolean)).toBe(true)
    expect(new Set(phones.map((p) => p.name)).size).toBe(phones.length)
  })

  it('has the real size of an iPhone 15 Pro', () => {
    expect(phoneCalled('iPhone 15 Pro')).toMatchObject({ width: 393, height: 852 })
    expect(phoneCalled('iPhone 15 Pro Max')).toMatchObject({ width: 430, height: 932 })
  })

  it('leaves a website as much as Safari does', () => {
    const { height, above, below } = phoneCalled('iPhone 17')
    expect(height - above - below).toBe(714)
  })

  it('falls back on a usual one', () => {
    expect(phoneCalled('Something else').name).toBe(USUAL)
  })

  it('fits every phone on every screen', () => {
    for (const screen of [[1180, 820], [820, 1180], [744, 1133], [1366, 620], [1920, 1080], [600, 700]]) {
      const [width, height] = screen
      for (const phone of phones) {
        const { scale, top, chin } = fitPhone(phone, { width, height })
        expect(scale).toBeLessThanOrEqual(1)
        expect(top - chin * scale).toBeGreaterThanOrEqual(85 - 0.01)
        expect(top + (phone.height + chin) * scale + 9).toBeLessThanOrEqual(height)
        expect(phone.width * scale + 18).toBeLessThanOrEqual(width)
      }
    }
  })
})
