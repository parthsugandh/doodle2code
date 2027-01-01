import { describe, expect, it } from 'vitest'
import { brandOf } from './brand'
import { EMPTY_SITE } from './site'

const logo = { file: 'a', width: 100, height: 50 }

describe('the logo of a website', () => {
  it('is its own name until there is one', () => {
    expect(brandOf(EMPTY_SITE, 'Corner Bakery')).toMatchObject({ text: 'Corner Bakery', logo: undefined, dark: false })
  })

  it('has no name beside your own logo, unless you ask for it', () => {
    expect(brandOf({ ...EMPTY_SITE, logo }, 'Corner Bakery').text).toBe('')
    expect(brandOf({ ...EMPTY_SITE, logo, logoText: { text: 'Corner' } }, 'Corner Bakery').text).toBe('Corner')
  })

  it('can go without a name', () => {
    expect(brandOf({ ...EMPTY_SITE, logoText: { text: '' } }, 'Corner Bakery').text).toBe('')
  })

  it('has your font and your color', () => {
    const brand = brandOf({ ...EMPTY_SITE, logoText: { text: 'Hi', face: 'caveat', color: '#b81f56' } }, '')
    expect(brand.words.face).toBe('caveat')
    expect(brand.color).toBe('#b81f56')
  })

  it('puts something dark behind light words, and behind a light logo', () => {
    expect(brandOf({ ...EMPTY_SITE, logoText: { text: 'Hi', color: '#ffffff' } }, '').dark).toBe(true)
    expect(brandOf({ ...EMPTY_SITE, logo: { ...logo, light: true }, logoText: { text: 'Hi' } }, '')).toMatchObject({ dark: true, color: '#ffffff' })
  })
})
