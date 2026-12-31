import { expect, test } from 'vitest'
import { eachPixel, outlinesIn, slopeIn } from './slopes'

const photo = (width: number, height: number, colorAt: (x: number, y: number) => number[]) => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) data.set([...colorAt(i % width, Math.floor(i / width)), 255], i * 4)
  return { data, width, height }
}
const countIn = (path: string) => {
  let count = 0
  eachPixel(outlinesIn(path), 100, 100, () => count++)
  return count
}

test('reads outlines with capital and small letters', () => {
  expect(outlinesIn('M1,2L5-3Z')).toEqual([[[1, 2], [5, -3]]])
  expect(outlinesIn('M1,2l4,1 2-3h2v-1Zm10,0l1,1Z')).toEqual([
    [[1, 2], [5, 3], [7, 0], [9, 0], [9, -1]],
    [[11, 2], [12, 3]],
  ])
  const curve = outlinesIn('M10,10c0,5 5,10 10,10Z')[0]
  expect(curve.at(-1)).toEqual([20, 20])
  expect(curve.length).toBeGreaterThan(4)
})

test('finds the pixels of a piece, without its holes and what is off the picture', () => {
  expect(countIn('M0,0L10,0L10,10L0,10Z')).toBe(100)
  expect(countIn('M0,0L10,0L10,10L0,10ZM2,2L2,4L4,4L4,2Z')).toBe(96)
  expect(countIn('M90,90L120,90L120,120L90,120Z')).toBe(100)
})

test('finds which way the color of a piece changes', () => {
  const slope = slopeIn('M0,0L40,0L40,20L0,20Z', photo(40, 20, (x) => [100 + 2 * x, 80, 60]), 0)!
  const [left, right] = slope.from[0] < slope.to[0] ? slope.colors : [...slope.colors].reverse()
  expect(left[0]).toBeCloseTo(100, 0)
  expect(right[0]).toBeCloseTo(178, 0)
  expect(right[1]).toBeCloseTo(80, 0)
  expect(slope.from[1]).toBeCloseTo(slope.to[1], 3)
})

test('keeps one color where a slope adds nothing', () => {
  const whole = 'M0,0L40,0L40,20L0,20Z'
  expect(slopeIn(whole, photo(40, 20, () => [100, 80, 60]), 0)).toBeNull()
  expect(slopeIn('M0,0L3,0L3,3L0,3Z', photo(40, 20, (x) => [6 * x, 0, 0]), 0)).toBeNull()
})

test('does not count what you see through', () => {
  const cut = photo(40, 20, (x) => (x > 35 ? [255, 0, 255] : [100, 80, 60]))
  expect(slopeIn('M0,0L40,0L40,20L0,20Z', cut, 0)).not.toBeNull()
  expect(slopeIn('M0,0L40,0L40,20L0,20Z', cut, 0, [255, 0, 255])).toBeNull()
})
