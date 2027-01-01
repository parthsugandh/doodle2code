import { describe, expect, it } from 'vitest'
import { stepsFor, type About } from './steps'

const DEVICES: About[] = [
  { hand: 'mouse', narrow: false, hovers: true },
  { hand: 'pencil', narrow: false, hovers: false },
  { hand: 'finger', narrow: true, hovers: false },
]

describe('the tour', () => {
  it.each(DEVICES)('is short and complete for $hand', (about) => {
    const steps = stepsFor(about)
    expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length)
    expect(steps[0].id).toBe('welcome')
    expect(steps.at(-1)!.id).toBe('finish')
    expect(steps.length).toBeGreaterThanOrEqual(10)
    expect(steps.length).toBeLessThanOrEqual(15)
    for (const step of steps) {
      expect(step.title.length, step.id).toBeGreaterThan(1)
      expect(step.text.length, step.id).toBeLessThanOrEqual(150)
      expect(step.text, step.id).not.toMatch(/undefined|practice/i)
      // It runs on your own website, so it never presses anything that changes it.
      expect(step.press, step.id).toBeUndefined()
    }
  })

  it('touches every main part: drawing, words, motion, links, slides, logo, preview and sharing', () => {
    const ids = stepsFor(DEVICES[0]).map((step) => step.id)
    expect(ids).toEqual(expect.arrayContaining(['draw', 'try-drawing', 'kind', 'add-words', 'motion', 'link', 'slides', 'design', 'logo', 'see-website', 'share']))
  })
})
