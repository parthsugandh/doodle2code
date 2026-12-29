import { describe, expect, it } from 'vitest'
import { createReady, recolor, stretches, stretchFrom } from './readyShapes'
import { createSolid, SOLIDS, turnBy, turnsItself, type SolidShape } from './solids'
import { addStroke, eraseAdded, eraseThings, kindOf, placeOf, wordsStyle } from './things'
import { answerOf, answers, feelOf } from './touch'

const make = (shape: SolidShape) => createSolid(shape, '#122ef1', 'slide-1', [500, 300])

describe('a shape in 3D', () => {
  it('lands with its middle on the spot, and lies on a flat shape of the same color', () => {
    for (const shape of Object.keys(SOLIDS) as SolidShape[]) {
      const thing = make(shape)
      const { left, top, width, height } = placeOf(thing)
      expect(left + width / 2).toBeCloseTo(500)
      expect(top + height / 2).toBeCloseTo(300)
      expect(thing.fill).toBe('#122ef1')
      expect(thing.strokes).toHaveLength(1)
    }
  })

  it('can be a button, with colors for every moment', () => {
    expect(kindOf(make('bar'))).toBe('button')
    const cube = make('cube')
    expect(answers(cube)).toBe(false)
    const button = { ...cube, kind: 'button' as const }
    expect(answers(button)).toBe(true)
    const { rest, over, press } = answerOf(button).face!
    expect(new Set([rest, over, press]).size).toBe(3)
    expect(wordsStyle({ ...button, look: 'neon' }).color).not.toBe(button.fill)
    expect(feelOf({ ...button, touch: { feel: 'ripple' } })).toBe('shrink')
  })

  it('turns around without end, but never upside down', () => {
    const cube = make('cube')
    expect(turnBy(cube, 10, 0).solid!.turn).toEqual([34, -34])
    expect(turnBy(cube, 500, 0).solid!.turn[0]).toBe(85)
    expect(turnBy(cube, 0, 360).solid!.turn[1]).toBeCloseTo(-34)
    expect(turnBy(cube, 0, -170).solid!.turn[1]).toBeCloseTo(156)
    const flat = createReady('square', 'icon', '#122ef1', 'slide-1', [0, 0])
    expect(turnBy(flat, 10, 10)).toBe(flat)
    expect(turnsItself({ ...flat, motion: 'turn' })).toBe(false)
    expect(turnsItself({ ...cube, motion: 'turn' })).toBe(true)
  })

  it('stays in 3D when it gets another color or size', () => {
    const bar = make('bar')
    expect(stretches(bar)).toBe(true)
    const wider = stretchFrom(bar, 100, 0)
    expect(wider.solid).toEqual(bar.solid)
    expect(placeOf(wider).width).toBeCloseTo(placeOf(bar).width + 100)
    expect(recolor(bar, '#ff0000').solid).toEqual(bar.solid)
    expect(stretches(make('cube'))).toBe(false)
  })

  it('is not drawn on or rubbed out in parts, only removed whole', () => {
    const cube = make('cube')
    const line = Array.from({ length: 20 }, (_, i): [number, number, number] => [450 + i * 5, 300, 0.5])
    const { things } = addStroke([cube], cube.id, line, { color: '#000', size: 4, thinning: 0 }, 'smooth', 'slide-1')
    expect(things).toHaveLength(2)
    expect(things[0]).toBe(cube)
    expect(eraseThings([cube], [390, 300], [600, 300], 30)).toEqual([cube])
    expect(eraseAdded([cube], [500, 300], 10)).toEqual([])
  })
})
