import { describe, expect, it } from 'vitest'
import { sizeOfWords } from './fonts'
import { EMPTY_SITE, liesOver, menuOf, MOST_SLIDES, webPages } from './site'
import { makeLayout, type Measure } from './templates'
import { kindOf, placeOf } from './things'
import { fillWebsite, partsOf, WEBSITE_NAMES, WEBSITES } from './websites'

const measure: Measure = (words) => {
  const lines = words.text.split('\n')
  const size = sizeOfWords(words)
  return { width: Math.max(...lines.map((l) => l.length)) * size * 0.5, height: lines.length * size * 1.2 }
}

describe('whole websites', () => {
  it.each(WEBSITE_NAMES)('%s has slides that belong together, on one web page', (name) => {
    const site = fillWebsite(EMPTY_SITE, name, measure)
    const parts = partsOf(name)
    expect(site.slides).toHaveLength(name === 'mosaic' ? 20 : 5)
    expect(site.slides.length).toBeLessThan(MOST_SLIDES)
    expect(webPages(site.slides)).toHaveLength(1)
    expect(new Set(site.slides.map(({ design }) => design?.style)).size).toBe(1)
    expect(site.slides.map(({ design }) => design?.palette)).toEqual(parts.map(({ look }) => look.palette))
    expect(new Set(site.slides.map((s) => s.name)).size).toBe(parts.length)
    for (const { id, height } of site.slides) {
      const things = site.things.filter((t) => t.slide === id)
      expect(things.length).toBeGreaterThan(0)
      for (const { left, top, width, height: tall } of things.map(placeOf)) {
        expect(Math.min(left, top)).toBeGreaterThanOrEqual(0)
        expect(left + width).toBeLessThanOrEqual(1024)
        expect(top + tall).toBeLessThanOrEqual(height)
      }
    }
    expect(new Set(site.things.map((t) => t.id)).size).toBe(site.things.length)
  })

  it.each(WEBSITE_NAMES)('%s has buttons that go to one of its slides', (name) => {
    const { slides, things } = fillWebsite(EMPTY_SITE, name, measure)
    const goal = (slides.find((s) => s.name === 'Contact' && name === 'mosaic') ?? slides.at(-1)!).id
    const buttons = things.filter((t) => kindOf(t) === 'button' && t.slide !== goal)
    expect(buttons.length).toBeGreaterThan(0)
    for (const { goesTo, slide } of buttons) {
      expect(slides.some((s) => s.id === goesTo)).toBe(true)
      expect(goesTo).not.toBe(slide)
    }
  })

  it.each(WEBSITE_NAMES)('%s only changes words that are there', (name) => {
    const { words } = WEBSITES[name]
    const said = partsOf(name).flatMap(({ layout, look }) =>
      makeLayout(layout, look, 'a', measure).flatMap((t) => (t.content?.type === 'text' ? [t.content.text] : [])),
    )
    const onButtons = ['Get started', 'Look around', 'Contact us', 'Choose', 'Write to us']
    for (const own of Object.keys(words)) expect([...said, ...onButtons]).toContain(own)
  })

  it('mosaic has a menu, cards that stay, and links that all lead somewhere', () => {
    const site = fillWebsite(EMPTY_SITE, 'mosaic', measure)
    expect(menuOf(site).map((s) => s.name)).toEqual(['Why us', 'How it works', 'Favorites', 'Questions', 'Contact'])
    expect(site.slides.filter((s) => s.stays)).toHaveLength(4)
    expect(site.slides.filter((_, i) => i > 0 && liesOver(site.slides[i - 1], site.slides[i], site.things))).toHaveLength(4)
    const names = partsOf('mosaic').map((part) => part.name)
    for (const goal of Object.values(WEBSITES.mosaic.links)) expect(names).toContain(goal)
    // The footer has links too, not only buttons.
    const footer = site.slides.at(-1)!.id
    expect(site.things.filter((t) => t.slide === footer && t.goesTo)).toHaveLength(8)
    expect(JSON.stringify(site).length).toBeLessThan(1_000_000)
  })
})
