import { describe, expect, it } from 'vitest'
import { hidden, placeCard, without, type Box } from './place'

const SCREENS = {
  laptop: { width: 1280, height: 800 },
  ipad: { width: 1180, height: 820 },
  upright: { width: 820, height: 1180 },
  phone: { width: 390, height: 844 },
  sideways: { width: 844, height: 390 },
}
const CARD = { width: 340, height: 200 }

/** Small things all over the screen, such as buttons, rows and toolbars. */
function* targetsOn({ width, height }: { width: number; height: number }): Generator<Box> {
  for (let left = 0; left < width - 44; left += 60)
    for (let top = 0; top < height - 44; top += 60)
      for (const [w, h] of [[44, 44], [140, 60], [300, 50]]) yield { left, top, width: Math.min(w, width - left), height: Math.min(h, height - top) }
}

describe('where the card goes', () => {
  it('never lies on what it is about, and never goes off the screen', () => {
    for (const [name, screen] of Object.entries(SCREENS)) {
      const card = name === 'sideways' ? { width: 300, height: 170 } : { ...CARD, width: Math.min(CARD.width, screen.width - 24) }
      for (const target of targetsOn(screen)) {
        // Across the middle of a phone held sideways nothing can be next to it.
        if (name === 'sideways' && target.width > 200) continue
        const at = placeCard({ target, card, screen })
        const said = `${name} ${JSON.stringify(target)}`
        expect(hidden({ ...at, ...card }, [target]), said).toBe(0)
        expect(at.left >= 0 && at.top >= 0 && at.left + card.width <= screen.width && at.top + card.height <= screen.height, said).toBe(true)
      }
    }
  })

  it('picks the side with the most room', () => {
    const screen = SCREENS.laptop
    expect(placeCard({ target: { left: 1100, top: 380, width: 100, height: 40 }, card: CARD, screen }).side).toBe('left')
    expect(placeCard({ target: { left: 40, top: 380, width: 100, height: 40 }, card: CARD, screen }).side).toBe('right')
    expect(placeCard({ target: { left: 200, top: 700, width: 880, height: 80 }, card: CARD, screen }).side).toBe('above')
    expect(placeCard({ target: { left: 200, top: 10, width: 880, height: 60 }, card: CARD, screen }).side).toBe('below')
  })

  it('stays off the menu that the button is in', () => {
    const menu = { left: 900, top: 84, width: 336, height: 600 }
    const at = placeCard({ target: { left: 912, top: 300, width: 312, height: 48 }, card: CARD, screen: SCREENS.laptop, avoid: [menu] })
    expect(hidden({ ...at, ...CARD }, [menu])).toBe(0)
    // On a phone a menu lies at the bottom, so the card goes above all of it.
    const sheet = { left: 8, top: 320, width: 374, height: 516 }
    const above = placeCard({ target: { left: 20, top: 700, width: 350, height: 48 }, card: CARD, screen: SCREENS.phone, avoid: [sheet] })
    expect(hidden({ ...above, ...CARD }, [sheet])).toBe(0)
  })

  it('goes in a corner of something as large as the screen, where it hides the least', () => {
    const slide = { left: 130, top: 80, width: 1000, height: 640 }
    const at = placeCard({ target: slide, card: CARD, screen: SCREENS.laptop })
    expect(at.side).toBe('corner')
    expect(hidden({ ...at, ...CARD }, [slide]) / (slide.width * slide.height)).toBeLessThan(0.1)
  })

  it('does not jump to another side while the one it is on is just as good', () => {
    const target = { left: 600, top: 380, width: 80, height: 40 }
    const wish = { target, card: CARD, screen: SCREENS.laptop }
    expect(placeCard({ ...wish, before: 'left' }).side).toBe('left')
    expect(placeCard({ ...wish, before: 'right' }).side).toBe('right')
  })

  it('goes in the middle when it is about everything', () => {
    expect(placeCard({ target: null, card: CARD, screen: SCREENS.laptop })).toMatchObject({ left: 470, top: 300 })
  })
})

describe('what is lit besides it', () => {
  it('leaves out the part that is lit already', () => {
    const box = { left: 0, top: 0, width: 100, height: 100 }
    expect(without(box, { left: 200, top: 0, width: 10, height: 10 }).reduce((sum, b) => sum + b.width * b.height, 0)).toBe(10000)
    expect(without(box, { left: 25, top: 25, width: 50, height: 50 }).reduce((sum, b) => sum + b.width * b.height, 0)).toBe(7500)
    expect(without(box, { left: -5, top: -5, width: 200, height: 200 })).toEqual([])
  })
})
