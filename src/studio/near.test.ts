import { expect, it } from 'vitest'
import { nearAt } from './near'

const slide = { left: 100, right: 1000, top: 90, bottom: 600 }

it('knows which corner you are at, from both sides of it', () => {
  expect(nearAt(slide, 90, 80)).toBe('top left')
  expect(nearAt(slide, 980, 110)).toBe('top right')
  expect(nearAt(slide, 1030, 620)).toBe('bottom right')
  expect(nearAt(slide, 130, 570)).toBe('bottom left')
})

it('stays with the corner on the way to the zoom buttons next to it', () => {
  expect(nearAt(slide, 860, 630)).toBe('bottom right')
  expect(nearAt(slide, 860, 580)).toBe('') // on the slide itself you are drawing
})

it('knows the middle of the bottom', () => {
  expect(nearAt(slide, 550, 640)).toBe('middle')
  expect(nearAt(slide, 480, 560)).toBe('middle')
})

it('leaves you alone anywhere else', () => {
  for (const [x, y] of [[550, 300], [20, 90], [550, 90], [550, 720], [1000, 350]]) expect(nearAt(slide, x, y)).toBe('')
})
