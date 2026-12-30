import { expect, it } from 'vitest'
import type { Point } from '../shape/geometry'
import { pickAllCircled } from './circle'

const ring = (x: number, y: number, r: number): Point[] =>
  Array.from({ length: 40 }, (_, i) => [x + r * Math.cos(i / 6.2), y + r * Math.sin(i / 6.2)])
const target = (name: string, left: number, top: number, width: number, height: number) => ({ name, box: { left, top, width, height } })

const logo = target('logo', 80, 80, 40, 40)
const button = target('button', 130, 90, 50, 20)
const photo = target('photo', 400, 0, 600, 600)
const names = (circle: Point[]) => pickAllCircled(circle, [logo, button, photo]).map(({ name }) => name)

it('takes everything in your circle together', () => {
  expect(names(ring(130, 100, 60))).toEqual(['logo', 'button'])
  expect(names(ring(100, 100, 30))).toEqual(['logo'])
})

it('takes the big thing when you circle a part of it', () => {
  expect(names(ring(700, 300, 60))).toEqual(['photo'])
})

it('takes nothing when there is nothing', () => {
  expect(names(ring(200, 500, 40))).toEqual([])
})
