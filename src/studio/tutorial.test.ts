import { describe, expect, it } from 'vitest'
import { placeCard, stepsFor, type Box } from './tutorial'

const ABOUTS = (['pencil', 'mouse', 'finger', 'none'] as const).flatMap((hand) =>
  [true, false].flatMap((narrow) => [true, false].map((blank) => ({ hand, narrow, blank }))),
)

describe('tutorial', () => {
  it('shows the finished website only at the end, so that it opens once', () => {
    for (const about of ABOUTS) {
      const needs = stepsFor(about).map((step) => step.needs === 'website')
      expect(needs.indexOf(true)).toBe(needs.length - needs.filter(Boolean).length)
    }
  })

  it('has no Reshape on a phone, where that tool is not', () => {
    for (const about of ABOUTS) {
      expect(stepsFor(about).some(({ text }) => text.includes('Reshape'))).toBe(!about.narrow)
    }
  })

  it('keeps the card on the screen and off what it is about, if there is room', () => {
    const screen = { width: 1180, height: 820 }
    const card = { width: 340, height: 180 }
    const targets: Box[] = [
      { left: 1040, top: 16, width: 124, height: 44 },
      { left: 300, top: 720, width: 580, height: 80 },
      { left: 10, top: 200, width: 80, height: 500 },
      { left: 1090, top: 40, width: 80, height: 740 },
    ]
    for (const target of targets) {
      const { left, top } = placeCard(target, card, screen)
      expect(left).toBeGreaterThanOrEqual(0)
      expect(top).toBeGreaterThanOrEqual(0)
      expect(left + card.width).toBeLessThanOrEqual(screen.width)
      expect(top + card.height).toBeLessThanOrEqual(screen.height)
      const apart =
        left >= target.left + target.width || left + card.width <= target.left || top >= target.top + target.height || top + card.height <= target.top
      expect(apart).toBe(true)
    }
  })

  it('lies on the lower end of something as big as the screen, above the tools', () => {
    const { top } = placeCard({ left: 0, top: 80, width: 390, height: 900 }, { width: 340, height: 180 }, { width: 390, height: 844 }, 700)
    expect(top + 180).toBe(688)
  })
})
