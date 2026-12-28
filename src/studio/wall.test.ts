import { expect, test } from 'vitest'
import { gridFor, openTiles } from './wall'

test('the tiles fill the desk on every iPad, turned either way', () => {
  for (const [width, height] of [[1180, 820], [820, 1106], [744, 1050], [1366, 1024]]) {
    const { columns, rows, side } = gridFor(width, height)
    expect(columns * side).toBeCloseTo(width)
    expect(rows * side).toBeGreaterThanOrEqual(height)
    expect(side).toBeGreaterThan(70)
    expect(side).toBeLessThan(86)
  }
})

test('only tiles you can see get a drawing', () => {
  const grid = { columns: 4, rows: 4, side: 100 }
  expect(openTiles(grid, [])).toHaveLength(16)
  // A slide over the two rows in the middle.
  const open = openTiles(grid, [{ left: 0, top: 100, right: 400, bottom: 300 }])
  expect([...open].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 12, 13, 14, 15])
})

test('a tile keeps its place in the order when the slide gets taller', () => {
  const grid = { columns: 6, rows: 6, side: 80 }
  const before = openTiles(grid, [{ left: 0, top: 0, right: 480, bottom: 160 }])
  const after = openTiles(grid, [{ left: 0, top: 0, right: 480, bottom: 320 }])
  expect(before.filter((i) => after.includes(i))).toEqual(after)
})
