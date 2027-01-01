import { describe, expect, it } from 'vitest'
import { sizeOfWords } from './fonts'
import { EMPTY_SITE, webPages } from './site'
import { LAYOUTS, makeLayout, type Measure } from './templates'
import { kindOf, placeOf } from './things'
import { fillWebsite, WEBSITE_NAMES, WEBSITES } from './websites'

const measure: Measure = (words) => {
  const lines = words.text.split('\n')
  const size = sizeOfWords(words)
  return { width: Math.max(...lines.map((l) => l.length)) * size * 0.5, height: lines.length * size * 1.2 }
}

describe('whole websites', () => {
  it.each(WEBSITE_NAMES)('%s has five slides in one look, on one web page', (name) => {
    const site = fillWebsite(EMPTY_SITE, name, measure)
    expect(site.slides).toHaveLength(5)
    expect(webPages(site.slides)).toHaveLength(1)
    expect(new Set(site.slides.map(({ design }) => design?.style)).size).toBe(1)
    const palettes = WEBSITES[name] as { palettes?: string[] }
    expect(site.slides.map(({ design }) => design?.palette)).toEqual(palettes.palettes ?? Array(5).fill(WEBSITES[name].look.palette))
    expect(new Set(site.slides.map((s) => s.name)).size).toBe(5)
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
    const last = slides.at(-1)!.id
    const buttons = things.filter((t) => kindOf(t) === 'button' && t.slide !== last)
    expect(buttons.length).toBeGreaterThan(0)
    for (const { goesTo, slide } of buttons) {
      expect(slides.some((s) => s.id === goesTo)).toBe(true)
      expect(goesTo).not.toBe(slide)
    }
  })

  it.each(WEBSITE_NAMES)('%s only changes words that are there', (name) => {
    const { slides, words } = WEBSITES[name]
    const said = slides.flatMap((layout) =>
      makeLayout(layout, LAYOUTS[layout].look, 'a', measure).flatMap((t) => (t.content?.type === 'text' ? [t.content.text] : [])),
    )
    const onButtons = ['Get started', 'Look around', 'Contact us', 'Choose', 'Write to us']
    for (const own of Object.keys(words)) expect([...said, ...onButtons]).toContain(own)
  })
})
