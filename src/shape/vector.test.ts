import { expect, test } from 'vitest'
import {
  addKnot, along, boxOfShapes, curvesOf, dropKnot, isSmooth, knotsToShow, moveShape, nearestOn, pullHandle, pullKnot, readPath, shapeBox,
  turnKnot, within, writePath, writeSvg, type Shape,
} from './vector'

const shape = (d: string, more: Partial<Shape> = {}): Shape => ({ id: 1, lines: readPath(d), fill: '#ff0000', stroke: null, width: 0, ...more })
const SQUARE = 'M0 0L100 0L100 100L0 100Z'

test('reads and writes a path without changing it', () => {
  for (const d of [SQUARE, 'M0 0C10 0 20 10 20 20L0 20Z', 'M1 2L3 4', `${SQUARE}M20 20L20 40L40 40Z`]) expect(writePath(readPath(d))).toBe(d)
})

test('reads every kind of line', () => {
  const [line] = readPath('m10 10h20v20h-20z')
  expect(line.closed).toBe(true)
  expect(line.knots.map((k) => k.at)).toEqual([[10, 10], [30, 10], [30, 30], [10, 30]])
  const box = shapeBox(shape('M0 50a50 50 0 0 1 100 0a50 50 0 0 1 -100 0Z'))
  expect(box.top).toBeCloseTo(0, 1)
  expect(box.height).toBeCloseTo(100, 1)
  expect(readPath('M0 0Q50 100 100 0T200 0')[0].knots).toHaveLength(3)
})

test('a line that ends where it began has no point twice', () => {
  const [line] = readPath('M0 0L10 0L10 10L0 0Z')
  expect(line.knots).toHaveLength(3)
})

test('pulls one point, and only that one', () => {
  const next = pullKnot(shape(SQUARE), { line: 0, knot: 1 }, [10, -5], new Set([0, 1, 2, 3]))
  expect(next.lines[0].knots.map((k) => k.at)).toEqual([[0, 0], [110, -5], [100, 100], [0, 100]])
})

test('points you do not see come along a little', () => {
  const line = shape('M0 0L10 0L20 0L30 0L40 0')
  const knots = pullKnot(line, { line: 0, knot: 2 }, [0, 10], new Set([0, 2, 4])).lines[0].knots
  expect(knots.map((k) => k.at[1])).toEqual([0, 5, 10, 5, 0])
})

test('a new point does not change the line', () => {
  const round = shape('M0 0C0 50 100 50 100 0Z')
  const next = addKnot(round, { line: 0, knot: 0, t: 0.5 })
  expect(next.lines[0].knots).toHaveLength(3)
  const [[whole], [half]] = [curvesOf(round.lines[0]), curvesOf(next.lines[0])]
  const [a, b] = [along(whole, 0.25), along(half, 0.5)]
  expect(b[0]).toBeCloseTo(a[0])
  expect(b[1]).toBeCloseTo(a[1])
  expect(addKnot(shape(SQUARE), { line: 0, knot: 3, t: 0.5 }).lines[0].knots[4].at).toEqual([0, 50])
})

test('finds the place on the outline nearest to you', () => {
  expect(nearestOn(shape(SQUARE), [50, 6])).toMatchObject({ line: 0, knot: 0, t: 0.5, away: 6 })
})

test('takes points away until there is no shape left', () => {
  const three = dropKnot(shape(SQUARE), { line: 0, knot: 0 })!
  expect(three.lines[0].knots).toHaveLength(3)
  expect(dropKnot(three, { line: 0, knot: 0 })).toBeNull()
})

test('makes a corner round and back', () => {
  const spot = { line: 0, knot: 1 }
  const round = turnKnot(shape(SQUARE), spot, true)
  expect(isSmooth(round.lines[0].knots[1])).toBe(true)
  expect(turnKnot(round, spot, false).lines[0].knots[1]).toEqual({ at: [100, 0] })
})

test('the other handle of a round point turns along', () => {
  const round = turnKnot(shape(SQUARE), { line: 0, knot: 1 }, true)
  const [x, y] = round.lines[0].knots[1].at
  const next = pullHandle(round, { line: 0, knot: 1 }, 'out', [x + 30, y]).lines[0].knots[1]
  expect(isSmooth(next)).toBe(true)
  expect(next.into![1]).toBeCloseTo(y)
})

test('shows no two points on top of each other, and corners first', () => {
  const [line] = readPath('M0 0L1 0L2 0L50 0L50 50Z')
  expect([...knotsToShow(line, 10)].sort()).toEqual([0, 3, 4])
})

test('knows what is in the part you circled', () => {
  const all = [shape(SQUARE), { ...moveShape(shape(SQUARE), ([x, y]) => [x + 300, y]), id: 2 }]
  expect(within(all, { left: 280, top: -10, width: 200, height: 200 })).toEqual([2])
})

test('writes a file with colors, lines and slopes', () => {
  const slope = { from: [0, 0] as [number, number], to: [100, 0] as [number, number], stops: [{ at: 0, color: '#000000' }, { at: 1, color: '#ffffff' }] }
  const shapes = [shape(SQUARE, { fill: slope }), shape('M0 0L50 50', { fill: null, stroke: '#00ff00', width: 10 })]
  const svg = writeSvg(shapes, boxOfShapes(shapes))
  expect(svg).toContain('viewBox="-5 -5 105 105"')
  expect(svg).toContain('fill="url(#g1)"')
  expect(svg).toContain('stroke="#00ff00" stroke-width="10"')
  expect(writeSvg([shape(SQUARE, { fill: '"><script>' })], boxOfShapes(shapes))).not.toContain('<script')
})
