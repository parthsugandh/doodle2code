import { expect, it } from 'vitest'
import { createHandFeel } from './handFeel'

const line = (step: number) => {
  const feel = createHandFeel()
  return Array.from({ length: 40 }, (_, i) => feel(i * step, 0, i * 8))
}

it('makes a fast line thinner than a slow one', () => {
  expect(line(20).at(-1)).toBeLessThan(0.4)
  expect(line(1).at(-1)).toBeGreaterThan(0.6)
})

it('never changes at once', () => {
  const feel = createHandFeel()
  const spots = [feel(0, 0, 0), feel(1, 0, 8), feel(90, 0, 16), feel(91, 0, 24)]
  for (const [i, pressure] of spots.slice(1).entries()) expect(Math.abs(pressure - spots[i])).toBeLessThan(0.06)
})

it('keeps going when two spots come at the same time', () => {
  const feel = createHandFeel()
  feel(0, 0, 5)
  expect(feel(30, 0, 5)).toBeCloseTo(0.51)
})
