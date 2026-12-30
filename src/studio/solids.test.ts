import { describe, expect, it } from 'vitest'
import { createReady, recolor, stretches, stretchFrom } from './readyShapes'
import { createStroke } from '../draw/drawing'
import { drawingOf, inwards } from './solidDrawing'
import { createSolid, deepOf, flatten, solidFor, solidify, SOLIDS, turnBy, turnsItself, withSolid, type ReadySolid } from './solids'
import { addStroke, eraseAdded, eraseThings, kindOf, placeOf, wordsStyle } from './things'
import { answerOf, answers, feelOf } from './touch'

const make = (shape: ReadySolid) => createSolid(shape, '#122ef1', 'slide-1', [500, 300])

describe('a shape in 3D', () => {
  it('lands with its middle on the spot, and lies on a flat shape of the same color', () => {
    for (const shape of Object.keys(SOLIDS) as ReadySolid[]) {
      const thing = make(shape)
      const { left, top, width, height } = placeOf(thing)
      expect(left + width / 2).toBeCloseTo(500)
      expect(top + height / 2).toBeCloseTo(300)
      expect(thing.fill).toBe('#122ef1')
      expect(thing.strokes).toHaveLength(1)
    }
  })

  it('sees two circles in each other as a ring', () => {
    const thing = createReady('circle', 'icon', '#e2a55f', 'slide-1', [500, 300])
    const [big, small] = [220, 90].map((size) => {
      const stroke = thing.strokes[0]
      const points = stroke.points.map(([x, y, p]): [number, number, number] => [110 + ((x - 110) * size) / 220, 110 + ((y - 110) * size) / 220, p])
      return { ...stroke, points, shape: { ...stroke.shape!, perfect: { ...stroke.shape!.perfect!, name: 'circle' as const } } }
    })
    expect(solidFor({ ...thing, strokes: [big, small] })).toBe('ring')
    expect(solidFor({ ...thing, strokes: [big] })).toBe('ball')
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

  it('turns to every side, always the way your finger goes', () => {
    const cube = make('cube')
    const from = (turn: [number, number, number], right: number, down: number) =>
      turnBy(withSolid(cube, { turn }), right, down).solid!.turn
    expect(from([0, 0, 0], 30, 0)).toEqual([0, 30, 0])
    expect(from([0, 0, 0], 0, 30)).toEqual([30, 0, 0])
    // Tipped on its side, moving to the right still goes to the right. That takes a roll.
    const [tip, turn, roll] = from([90, 0, 0], 30, 0)
    expect([tip, turn, Math.abs(roll!)]).toEqual([90, 0, 30])
    // All the way around, over the top and back.
    let over = cube
    for (let i = 0; i < 36; i++) over = turnBy(over, 0, 10)
    over.solid!.turn.forEach((d, i) => expect(Math.abs(d! - cube.solid!.turn[i]!)).toBeLessThan(2))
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

describe('a drawing that becomes 3D', () => {
  const draw = (...lines: [number, number][][]) => {
    let things: ReturnType<typeof addStroke>['things'] = []
    let on: number | null = null
    for (const line of lines) {
      const points = line.map(([x, y]): [number, number, number] => [x, y, 0.5])
      const added = addStroke(things, on, points, { color: '#122ef1', size: 6, thinning: 0 }, 'perfect', 'slide-1')
      things = added.things
      on = things.at(-1)!.id
    }
    return things.at(-1)!
  }
  const round = (x: number, y: number, r: number) =>
    Array.from({ length: 61 }, (_, i): [number, number] => [x + r * Math.cos(i * 0.10472), y + r * Math.sin(i * 0.10472)])
  const corners = (...tips: [number, number][]) =>
    tips.slice(1).flatMap(([x, y], i) =>
      Array.from({ length: 21 }, (_, k): [number, number] => [
        tips[i][0] + ((x - tips[i][0]) * k) / 20,
        tips[i][1] + ((y - tips[i][1]) * k) / 20,
      ]),
    )

  it('becomes the solid it looks like', () => {
    expect(solidFor(draw(round(300, 300, 100)))).toBe('ball')
    expect(solidFor(draw(corners([100, 100], [300, 100], [300, 300], [100, 300], [100, 100])))).toBe('cube')
    expect(solidFor(draw(corners([200, 100], [300, 300], [100, 300], [200, 100])))).toBe('pyramid')
    expect(solidFor(draw(corners([100, 100], [200, 300], [300, 100], [100, 100])))).toBe('own') // on its tip
    expect(solidFor(draw(corners([100, 100], [200, 200], [300, 100])))).toBe('own') // open
  })

  it('goes back to exactly the drawing it was', () => {
    const flat = draw(round(300, 300, 100))
    const ball = solidify(flat, solidFor(flat))
    expect(placeOf(ball)).toEqual(placeOf(flat))
    expect(ball.look).toBe('puffy')
    expect({ ...flatten(ball), solid: undefined }).toEqual({ ...flat, solid: undefined })
  })

  it('looks as it did before when you go back to flat', () => {
    const puffy = { ...draw(round(300, 300, 100)), look: 'puffy' as const }
    const cube = solidify(solidify(puffy, 'ball'), 'cube')
    expect({ ...flatten(cube), solid: undefined }).toEqual({ ...puffy, solid: undefined })
  })

  it('keeps how you turned it and how it is used when it gets another shape', () => {
    const cube = solidify(draw(round(300, 300, 100)), 'cube')
    const turned = turnBy({ ...cube, kind: 'button', words: 'Go' }, 40, 10)
    const cone = solidify(turned, 'cone')
    expect(cone.solid!.turn).toEqual(turned.solid!.turn)
    expect(cone.words).toBe('Go')
    expect(answers(cone)).toBe(true)
    // Not turned yet: then it stands as this shape stands best.
    expect(solidify(cube, 'cone').solid!.turn).toEqual(createSolid('cone', '#000', '', [0, 0]).solid!.turn)
  })

  it('gives your outline thickness, and lays what is inside on top', () => {
    const face = draw(round(300, 300, 100), corners([260, 330], [300, 350], [340, 330]))
    expect(face.strokes).toHaveLength(2)
    const { parts, lines, deep } = drawingOf(face.strokes)
    expect(parts).toHaveLength(1)
    expect(lines).toMatchObject([{ inside: true, closed: false }])
    expect(deepOf(solidify(face, 'own'))).toBe(deep)
    expect(deepOf(withSolid(solidify(face, 'own'), { deep: 0.9 }))).toBe(0.9)
    expect(Math.max(...parts[0].flat().map(Math.abs))).toBeLessThan(1.01)
  })

  it('makes loose lines round, even a dot', () => {
    const thing = { ...draw(corners([100, 100], [200, 200], [300, 100])) }
    expect(drawingOf(thing.strokes).parts).toHaveLength(0)
    const dot = drawingOf([createStroke([[50, 50, 0.5]], { color: '#000', size: 8, thinning: 0 })])
    expect(dot.lines[0].points).toHaveLength(1)
    expect(dot.lines[0].radius).toBeGreaterThan(0)
  })

  it('rounds the edges of a star without any point staying behind or crossing over', () => {
    const tips = Array.from({ length: 11 }, (_, i): [number, number] => {
      const [angle, r] = [(i * Math.PI) / 5, i % 2 ? 45 : 100]
      return [300 + r * Math.sin(angle), 300 - r * Math.cos(angle)]
    })
    const [star] = drawingOf(draw(corners(...tips)).strokes).parts
    const inner = inwards(star, 0.09)
    expect(inner).toHaveLength(star.length)
    const away = ([x, y]: [number, number]) =>
      Math.min(
        ...star.map(([ax, ay], i) => {
          const [bx, by] = star[(i + 1) % star.length]
          const [dx, dy] = [bx - ax, by - ay]
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
          return Math.hypot(ax + dx * t - x, ay + dy * t - y)
        }),
      )
    for (const p of inner) expect(away(p)).toBeGreaterThan(0.08)
  })
})
