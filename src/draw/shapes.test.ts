import { describe, expect, it } from 'vitest'
import type { InkPoint } from '../ink/stroke'
import { boundsOf, type Point } from '../shape/geometry'
import { handDrawn, lines, oval, STAR } from '../shape/handDrawn'
import type { DrawnStroke } from './drawing'
import { erase } from './erase'
import { addShape, changeShape, shapeAt } from './shapes'

const ink = { color: '#e2412f', size: 6, thinning: 0 }
const hand = (places: Point[], seed = 7) => handDrawn(lines(places), 1, seed)
const drawAll = (strokes: InkPoint[][], style = ink) =>
  strokes.reduce<DrawnStroke[]>((all, points) => addShape(all, points, style, 'perfect')!.strokes, [])
const nameOf = (stroke: DrawnStroke) => stroke.shape?.perfect?.name

const seeds = [1, 2, 3, 4, 5, 6]

describe('shapes made of several strokes', () => {
  it.each(seeds)('makes a triangle from three lines (hand %i)', (seed) => {
    const all = drawAll([
      hand([[100, 20], [30, 150]], seed),
      hand([[35, 152], [180, 148]], seed + 1),
      hand([[176, 155], [104, 16]], seed + 2),
    ])
    expect(all).toHaveLength(1)
    expect(nameOf(all[0])).toBe('triangle')
  })

  it.each(seeds)('makes a box from four lines, in any order or direction (hand %i)', (seed) => {
    const all = drawAll([
      hand([[30, 30], [230, 30]], seed),
      hand([[230, 140], [30, 140]], seed + 1), // not touching anything yet
      hand([[226, 26], [232, 146]], seed + 2),
      hand([[30, 145], [28, 24]], seed + 3),
    ])
    expect(all).toHaveLength(1)
    expect(nameOf(all[0])).toBe('rectangle')
  })

  it('makes a circle from two halves', () => {
    const all = drawAll([handDrawn(oval(80, 80, 0, 0.5)), handDrawn(oval(80, 80, 0.51, 0.99), 1, 3)])
    expect(all).toHaveLength(1)
    expect(nameOf(all[0])).toBe('circle')
  })

  it('trims lines that cross where they meet', () => {
    const [shape] = drawAll([
      hand([[100, 0], [20, 160]]),
      hand([[10, 145], [200, 145]]),
      hand([[185, 160], [92, 2]]),
    ])
    const { left, right, bottom } = boundsOf(shape.points)
    expect(left).toBeGreaterThan(22)
    expect(right).toBeLessThan(182)
    expect(bottom).toBeLessThan(150)
  })

  it('leaves these apart: far away, another colour, a finished shape, the middle of a line', () => {
    const line = hand([[0, 0], [200, 0]])
    const box = hand([[0, 0], [200, 0], [200, 100], [0, 100], [0, 0]])
    expect(drawAll([line, hand([[260, 60], [300, 200]])])).toHaveLength(2)
    expect(drawAll([box, hand([[200, 0], [300, -50]])])).toHaveLength(2)
    expect(drawAll([line, hand([[100, 0], [100, 150]])])).toHaveLength(2)
    const blue = { ...ink, color: '#0f2ef1' }
    expect(addShape(drawAll([line]), hand([[200, 4], [200, 90]]), blue, 'perfect')?.strokes).toHaveLength(2)
  })
})

describe('one stroke', () => {
  // Traced from the two boxes in the GoodNotes recording.
  const roughBoxes: Point[][] = [
    [[905, 615], [915, 645], [914, 690], [908, 710], [945, 721], [1015, 711], [1021, 700], [1005, 655], [998, 600], [985, 607], [918, 612], [905, 615]],
    [[255, 1655], [258, 1690], [254, 1728], [290, 1737], [332, 1744], [341, 1738], [340, 1690], [347, 1660], [335, 1657], [290, 1659], [256, 1661]],
  ]

  it.each(roughBoxes)('snaps a very rough box, as GoodNotes does', (...box) => {
    const [shape] = drawAll([hand(box)])
    expect(['square', 'rectangle']).toContain(nameOf(shape))
  })

  it('straightens the sides of a star and keeps its points', () => {
    const [star] = drawAll([hand(STAR)])
    expect(nameOf(star)).toBe('straight sides')
    expect(star.path.match(/L/g)).toHaveLength(9)
  })

  it('ignores a tap', () => {
    expect(addShape([], [[5, 5, 0.5]], ink, 'smooth')).toBeNull()
  })
})

describe('changing a shape afterwards', () => {
  const strokes = drawAll([hand([[30, 30], [230, 34], [226, 140], [30, 136], [30, 30]])])
  const { id } = strokes[0]

  it('switches between finishes, and keeps its id', () => {
    const mine = changeShape(strokes, id, { finish: 'smooth' })
    expect(mine[0].id).toBe(id)
    expect(mine[0].path).not.toBe(strokes[0].path)
    expect(changeShape(mine, id, { finish: 'sketch' })[0].isLine).toBe(false)
    expect(changeShape(mine, id, { finish: 'perfect' })[0].path).toBe(strokes[0].path)
  })

  it('is found by touching its line or its inside', () => {
    expect(shapeAt(strokes, [32, 80])?.id).toBe(id)
    expect(shapeAt(strokes, [130, 80])?.id).toBe(id)
    expect(shapeAt(strokes, [400, 80])).toBeUndefined()
  })

  it('can be partly erased, and is then just lines', () => {
    const left = erase(strokes, [130, 20], [130, 45], 10)
    expect(left.length).toBeGreaterThan(0)
    expect(left.every((s) => !s.shape && s.path.startsWith('M'))).toBe(true)
    const xs = left.flatMap((s) => s.points.filter((p) => p[1] < 60).map((p) => p[0]))
    expect(xs.some((x) => x > 119 && x < 141)).toBe(false)
  })
})
