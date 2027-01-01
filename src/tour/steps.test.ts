import { describe, expect, it } from 'vitest'
import { goesOn, SECTIONS, stepsFor, type About } from './steps'

const DEVICES: About[] = [
  { hand: 'mouse', narrow: false, hovers: true },
  { hand: 'pencil', narrow: false, hovers: false },
  { hand: 'finger', narrow: true, hovers: false },
]

describe('the steps of the tour', () => {
  it.each(DEVICES)('are all there for $hand', (about) => {
    const steps = stepsFor(about)
    expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length)
    expect(steps[0].id).toBe('welcome')
    expect(steps.at(-1)!.id).toBe('finish')
    // The parts come in their order. A phone has no Reshape, so it has no part for it.
    const parts = [...new Set(steps.map((step) => step.section))]
    expect(parts).toEqual(SECTIONS.filter((section) => parts.includes(section)))
    expect(parts.length).toBe(about.narrow ? SECTIONS.length - 1 : SECTIONS.length)
    for (const step of steps) {
      expect(step.title.length, step.id).toBeGreaterThan(1)
      expect(step.text.length, step.id).toBeLessThanOrEqual(190)
      expect(step.text, step.id).not.toMatch(/undefined/)
    }
    expect(steps.length).toBeGreaterThan(140)
  })

  it('walks through every way of moving', () => {
    const ids = stepsFor(DEVICES[0]).map((step) => step.id)
    for (const name of ['pop', 'up', 'side', 'flip', 'drop', 'draw', 'rise', 'light', 'still']) expect(ids).toContain(`comes-${name}`)
    for (const name of ['wobble', 'bounce', 'float', 'draw', 'turn', 'follow', 'still']) expect(ids).toContain(`tapped-${name}`)
    expect(ids).toEqual(expect.arrayContaining(['path', 'draw-path', 'pace', 'path-again', 'all-motion', 'see-motion']))
  })

  it('opens the profile menu, the share window and the code', () => {
    const steps = stepsFor(DEVICES[0])
    const opens = (id: string) => steps.find((step) => step.id === id)?.open ?? []
    expect(opens('menu')).toContain('.account')
    expect(opens('files')).toContain('.code-row')
    expect(opens('which-phone')).toContain('.which-phone')
  })

  it('keeps a menu open for the next step only when that step opens the same one', () => {
    const steps = stepsFor(DEVICES[0])
    const [line, smooth] = ['line-sketch', 'line-smooth'].map((id) => steps.find((step) => step.id === id)!)
    expect(goesOn(line, smooth)).toBe(true)
    const account = steps.find((step) => step.id === 'account')!
    expect(goesOn(smooth, account)).toBe(false)
  })
})
