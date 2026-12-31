import { describe, expect, it } from 'vitest'
import { EDGE, fillClear, packed } from './photo'

const picture = (...colors: [number, number, number, number][]) => ({ data: new Uint8ClampedArray(colors.flat()), width: colors.length, height: 1 })
const path = (line: string, color: string) => `<path d="${line}" fill="${color}"/>`

describe('packed', () => {
  it('puts pieces of almost the same color together', () => {
    const svg = packed(path('M0,0L1,1Z', '#101010') + path('M5,5L6,6Z', '#111111') + path('M8,8L9,9Z', '#ff8000'), 40, 30, null)
    expect(svg.match(/<g fill/g)).toHaveLength(2)
    expect(svg).toContain('<path d="M0,0L1,1Z"/><path d="M5,5L6,6Z"/></g>')
  })

  it('cuts off the edge that was added', () => {
    expect(packed(path('M0,0L1,1Z', '#101010'), 40, 30, null)).toContain(`viewBox="${EDGE} ${EDGE} 40 30"`)
  })

  it('leaves out what you see through', () => {
    const svg = packed(path('M0,0L1,1Z', '#fe02ff') + path('M5,5L6,6Z', '#111111'), 40, 30, '#ff00ff')
    expect(svg.match(/<path/g)).toHaveLength(1)
    expect(svg).not.toContain('<rect')
    expect(packed(path('M0,0L1,1Z', '#ff00ff'), 40, 30, '#ff00ff')).toBe('')
  })
})

describe('fillClear', () => {
  it('leaves a photo without see-through parts alone', () => {
    const photo = picture([10, 20, 30, 255], [40, 50, 60, 255])
    expect(fillClear(photo)).toBeNull()
    expect([...photo.data]).toEqual([10, 20, 30, 255, 40, 50, 60, 255])
  })

  it('takes a color that is not on the photo', () => {
    const pink: [number, number, number, number] = [255, 0, 250, 255]
    const photo = picture(...Array.from({ length: 14 }, () => pink), [9, 9, 9, 0])
    const nothing = fillClear(photo)
    expect(nothing).not.toBe('#ff00ff')
    expect(photo.data.at(-1)).toBe(255)
  })
})
