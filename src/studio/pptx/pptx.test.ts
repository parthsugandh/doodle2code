import { describe, expect, it } from 'vitest'
import { change, fromHex, hexOf } from './colors'
import { measure, outlines, type Shape } from './geometry'
import packed from './shapes.json'

const shapes = packed as Record<string, Shape>

describe('the shapes of a PowerPoint', () => {
  it('knows all of them, and each has an outline at every size', () => {
    expect(Object.keys(shapes)).toHaveLength(187)
    for (const [name, shape] of Object.entries(shapes)) {
      for (const [w, h] of [[900, 300], [300, 900], [1000, 0]]) {
        for (const { d } of outlines(shape, w, h, '', 1)) expect(d, name).not.toMatch(/NaN|Infinity|undefined/)
      }
    }
  })

  it('keeps a corner as round when the shape gets wider', () => {
    const corner = (w: number, pulled = '') => measure(shapes.roundRect, w, 100, pulled)('x1')
    expect(corner(100)).toBeCloseTo(16.667)
    expect(corner(400)).toBeCloseTo(16.667)
    expect(corner(400, 'adj val 50000')).toBe(50)
    expect(corner(400, 'adj val 90000')).toBe(50) // more than half does not fit
  })

  it('draws a circle in the size of the page', () => {
    const [{ d }] = outlines(shapes.ellipse, 200, 100, '', 0.5)
    // By way of the top, the right and the bottom, back to where it began.
    const stops = d.match(/[\d.]+ [\d.]+(?=A|Z)/g)
    expect(stops?.filter((_, i) => i % 2 === 0)).toEqual(['0 25', '50 0', '100 25', '50 50', '0 25'])
    // An angle is the one you see, so halfway is as far to the left as it is up.
    expect(stops?.[1]).toBe('27.639 2.639')
  })

  it('knows which way a line goes, for the head of an arrow', () => {
    const [{ ends }] = outlines(shapes.line, 100, 100, '', 1)
    expect(ends?.[1]).toEqual({ x: 100, y: 100, angle: Math.PI / 4 })
    expect(outlines(shapes.rect, 100, 100, '', 1)[0].ends).toBeNull()
  })
})

describe('the colors of a PowerPoint', () => {
  const from = (hex: string, ...steps: [string, number][]) => hexOf(steps.reduce(change, fromHex(hex)))

  it('makes a color of the theme lighter and darker, the way PowerPoint does', () => {
    // The blue of Office: "lighter 80%" and "darker 25%" in its menu.
    expect(from('4472C4', ['lumMod', 0.2], ['lumOff', 0.8])).toBe('#dae3f3')
    expect(from('4472C4', ['lumMod', 0.75])).toBe('#2f5597')
  })

  it('leaves gray gray, and white white', () => {
    expect(from('808080', ['satMod', 2])).toBe('#808080')
    expect(from('FFFFFF', ['tint', 0.5], ['lumMod', 1.2])).toBe('#ffffff')
    expect(from('123456', ['shade', 0])).toBe('#000000')
  })
})
