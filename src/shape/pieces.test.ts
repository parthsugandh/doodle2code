import { expect, test } from 'vitest'
import { layered, readTraced, split, tidy } from './pieces'
import { shapeBox } from './vector'

const square = (x: number, y: number, size: number) => `M${x} ${y}L${x + size} ${y}L${x + size} ${y + size}L${x} ${y + size}Z`
const svg = (...paths: [fill: string, d: string][]) => `<svg>${paths.map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('')}</svg>`

test('two letters of one color become two shapes, and holes stay in theirs', () => {
  const pieces = split(readTraced(svg(['#111111', square(0, 0, 50) + square(10, 10, 20) + square(100, 0, 40)]))[0])
  expect(pieces.map((p) => p.holes.length)).toEqual([1, 0])
})

test('something inside a hole is a shape of its own', () => {
  const pieces = split(readTraced(svg(['#111111', square(0, 0, 90) + square(10, 10, 60) + square(20, 20, 30)]))[0])
  expect(pieces.map((p) => p.holes.length)).toEqual([1, 0])
})

test('the paper goes on under a letter that was cut out of it', () => {
  const traced = readTraced(svg(['#ffffff', square(0, 0, 200) + square(50, 50, 60)], ['#111111', square(50, 50, 60)]))
  const shapes = layered(traced.flatMap(split))
  expect(shapes.map((s) => [s.fill, s.lines.length])).toEqual([['#ffffff', 1], ['#111111', 1]])
})

test('what you see through an "o" is a hole in it, not a dot on it', () => {
  const o = square(50, 50, 80) + square(70, 70, 40)
  const traced = readTraced(svg(['#ffffff', square(0, 0, 200) + square(50, 50, 80) + square(70, 70, 40)], ['#111111', o]))
  const shapes = layered(traced.flatMap(split))
  expect(shapes.map((s) => [s.fill, s.lines.length])).toEqual([['#ffffff', 1], ['#111111', 2]])
})

test('reads a slope and a place', () => {
  const text = `<linearGradient id="a" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="10" y2="0"><stop offset="0%" stop-color="#000000"/><stop offset="100%" stop-color="#ffffff"/></linearGradient><path fill="url(#a)" d="${square(0, 0, 10)}" transform="translate(5,6)"/>`
  const [shape] = readTraced(text)
  expect(shape.fill).toMatchObject({ from: [5, 6], to: [15, 6] })
  expect(shapeBox(shape)).toMatchObject({ left: 5, top: 6 })
})

test('a photo keeps its largest shapes, inside its own edges', () => {
  const traced = readTraced(svg(['#888888', square(-20, -20, 240)], ['#111111', square(10, 10, 50)], ['#222222', square(80, 80, 5)]))
  const shapes = tidy(traced, 200, 200, 2)
  expect(shapes.map((s) => s.fill)).toEqual(['#888888', '#111111'])
  expect(shapeBox(shapes[0])).toEqual({ left: 0, top: 0, width: 200, height: 200 })
})
