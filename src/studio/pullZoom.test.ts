import { expect, it } from 'vitest'
import { caught, pulledZoom, stepped, zoomNear } from './pullZoom'

const slide = { zoom: 1, width: 1000, height: 700, across: 0.5, down: 0.5 }

it('keeps the corner under your finger', () => {
  expect(pulledZoom(slide, -100, -70)).toBe(0.8) // 200 narrower, half of it at this side
  expect(pulledZoom(slide, 50, 35)).toBe(1.1)
})

it('works from every corner, also when the slide only grows down', () => {
  expect(pulledZoom({ ...slide, across: -0.5, down: -0.5 }, -50, -35)).toBe(1.1)
  expect(pulledZoom({ ...slide, down: 1 }, 50, 70)).toBe(1.1)
  expect(pulledZoom({ ...slide, down: 0 }, 50, 0)).toBe(1.1)
})

it('stops at the smallest and the biggest size', () => {
  expect(pulledZoom(slide, -900, -900)).toBe(0.5)
  expect(pulledZoom(slide, 900, 900)).toBe(1.2)
})

it('makes 100% easy to find', () => {
  expect([0.985, 1, 1.015].map(zoomNear)).toEqual([1, 1, 1])
  expect(zoomNear(1.05)).toBe(1.05)
})

it('steps to the next ten, and stops at both ends', () => {
  expect([1, 1.04, 1.1, 1.2].map((zoom) => stepped(zoom, 1))).toEqual([1.1, 1.1, 1.2, 1.2])
  expect([1, 0.93, 0.6, 0.5].map((zoom) => stepped(zoom, -1))).toEqual([0.9, 0.9, 0.5, 0.5])
})

it('does not go in and out of 100% with a trembling finger', () => {
  expect(caught(1, 0.975)).toBe(1)
  expect(caught(1, 0.95)).toBe(0.95)
  expect(caught(0.95, 0.975)).toBe(0.975)
})
