import { describe, expect, it } from 'vitest'
import { isStale, keepsAsIs } from './pictures'
import { copySlide, picturesIn, SAMPLE_SITE } from './site'
import { createContent } from './things'

const file = (type: string, size: number) => ({ type, size }) as Blob

describe('pictures', () => {
  it('redraws photos, which can hold the place they were taken, and anything too big', () => {
    expect(keepsAsIs(file('image/jpeg', 1000), 100, 100)).toBe(false)
    expect(keepsAsIs(file('image/png', 1000), 100, 100)).toBe(true)
    expect(keepsAsIs(file('image/png', 1000), 5000, 100)).toBe(false)
    expect(keepsAsIs(file('image/svg+xml', 9_000_000), 100, 100)).toBe(false)
  })

  it('only throws out old pictures that nothing uses', () => {
    const now = 1_800_000_000_000
    const old = `${now - 2 * 86_400_000}-abc`
    expect(isStale(old, new Set(), now)).toBe(true)
    expect(isStale(old, new Set([old]), now)).toBe(false)
    expect(isStale(`${now - 1000}-abc`, new Set(), now)).toBe(false)
  })

  it('finds all of them in a website, also on a copied slide', () => {
    const photo = { type: 'picture', file: 'a', about: '', behind: false, width: 1, height: 1 } as const
    const slides = SAMPLE_SITE.slides.map((s, i) => (i === 0 ? { ...s, pictures: { pot: 'b' } } : s))
    const site = { slides, things: [createContent(photo, 'slide-1', [0, 0])] }
    expect(picturesIn(site)).toEqual(new Set(['a', 'b']))
    const copied = copySlide(site, 'slide-1').site
    expect(copied.slides[1].pictures).toEqual({ pot: 'b' })
    expect(copied.things).toHaveLength(2)
  })
})
