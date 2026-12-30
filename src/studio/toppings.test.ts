import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { createReady } from './readyShapes'
import { drawingOf } from './solidDrawing'
import { build, buildBox } from './solidShapes'
import { createSolid, flatten, solidFor, solidify, withTopping } from './solids'
import { wordsStyle, type Thing } from './things'
import { BITS, type Bit } from './toppings'
import { iced, scatter, spotsOn } from './toppingShapes'

const SIZE = { wide: 1, tall: 1, deep: 1 }
const ONE = new Vector3(1, 1, 1)
const donut = () => createSolid('ring', '#e2a55f', 'slide-1', [500, 300])

describe('icing and sprinkles', () => {
  it('stay when it gets another shape, and go when there is nothing left', () => {
    const sweet = withTopping(donut(), { bit: 'sprinkles', icing: '#ff8fb8' })
    expect(solidify(sweet, 'cylinder').solid!.topping).toEqual({ bit: 'sprinkles', icing: '#ff8fb8' })
    const bare = withTopping(withTopping(sweet, { bit: undefined }), { icing: undefined })
    expect(bare.solid!.topping).toBeUndefined()
    expect(flatten(sweet).solid).toBeUndefined()
  })

  it('make words readable on the icing, where that is under them', () => {
    const dark = { ...donut(), fill: '#ffffff' }
    const words = (thing: Thing) => wordsStyle(thing).color
    expect(words(withTopping(dark, { icing: '#5a2f1c' }))).not.toBe(words(dark))
    // On a can it is only on the lid.
    const can = solidify(dark, 'cylinder')
    expect(words(withTopping(can, { icing: '#5a2f1c' }))).toBe(words(can))
  })

  it('see two circles in each other as a donut', () => {
    const [big, small] = [220, 90].map((size) => {
      const thing = createReady('circle', 'icon', '#e2a55f', 'slide-1', [500, 300])
      const by = size / 220
      const stroke = thing.strokes[0]
      const points = stroke.points.map(([x, y, p]): [number, number, number] => [110 + (x - 110) * by, 110 + (y - 110) * by, p])
      return { ...stroke, points, shape: { ...stroke.shape!, perfect: { ...stroke.shape!.perfect!, name: 'circle' as const } } }
    })
    const thing = createReady('circle', 'icon', '#e2a55f', 'slide-1', [500, 300])
    expect(solidFor({ ...thing, strokes: [big, small] })).toBe('ring')
    expect(solidFor({ ...thing, strokes: [big] })).toBe('ball')
  })

  it('cover the upper part, and lie just on the solid', () => {
    for (const shape of ['ball', 'cylinder', 'cone', 'pyramid'] as const) {
      const at = iced(build(shape), shape, SIZE, ONE).getAttribute('position').array
      let [low, high] = [1, -1]
      for (let i = 1; i < at.length; i += 3) [low, high] = [Math.min(low, at[i]), Math.max(high, at[i])]
      expect(high).toBeGreaterThan(0.75)
      expect(low).toBeGreaterThan(-0.4)
      expect([...at].every(Number.isFinite)).toBe(true)
    }
    const size = { wide: 0.72, tall: 0.72, deep: 0.72 }
    const cube = iced(buildBox('cube', size), 'cube', { ...SIZE, deep: 0.72 }, ONE)
    expect(cube.getAttribute('position').count / 3).toBeLessThan(120_000)
  })

  it('lie apart, always in the same places, and more of them only adds some', () => {
    const base = build('ball')
    const { spots } = spotsOn(base, 'ball', SIZE, ONE, false)
    expect(spotsOn(base, 'ball', SIZE, ONE, false).spots[7].at).toEqual(spots[7].at)
    const first = spots.slice(0, 150)
    for (const [i, a] of first.entries()) for (const b of first.slice(i + 1)) expect(a.at.distanceTo(b.at)).toBeGreaterThan(0.12)
    const top = spotsOn(base, 'ball', SIZE, ONE, true)
    expect(top.spots.every(({ at }) => at.y > 0)).toBe(true)

    const own = drawingOf(createReady('square', 'icon', '#122ef1', 'slide-1', [500, 300]).strokes)
    const many = (bit: Bit, amount: number) => scatter(spotsOn(base, 'ball', SIZE, ONE, false), { bit, amount }, own, null, 1, null)[0].count
    for (const bit of Object.keys(BITS) as Bit[]) {
      expect(many(bit, 0.1)).toBeGreaterThan(0)
      expect(many(bit, 2)).toBeGreaterThan(many(bit, 0.5))
    }
  })

  it('leave the words free', () => {
    const spots = spotsOn(build('ball'), 'ball', SIZE, ONE, false)
    const free = { name: 'left', taken: (at: Vector3) => at.x < 0 }
    const count = (f: typeof free | null) => scatter(spots, { bit: 'stars' }, null, null, 1, f)[0].count
    expect(count(free)).toBeLessThan(count(null) * 0.65)
  })
})
