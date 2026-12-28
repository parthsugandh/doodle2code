import { describe, expect, it } from 'vitest'
import { isTablet } from './hands'
import { createReady, readyOf, recolor, stretch, stretches, stretchFrom, type ReadyShape } from './readyShapes'
import { bodyOf, eraseThings, kindName, kindOf, placeOf, resize } from './things'

const add = (shape: ReadyShape, use: 'button' | 'icon' = 'button') => createReady(shape, use, '#0f2ef1', 'slide-1', [500, 300])

describe('ready-made shapes', () => {
  it('sit around the spot where they were added, filled and closed', () => {
    for (const shape of ['square', 'rectangle', 'rounded', 'circle'] as const) {
      const thing = add(shape)
      const { left, top, width, height } = placeOf(thing)
      expect(left + width / 2).toBeCloseTo(500, 0)
      expect(top + height / 2).toBeCloseTo(300, 0)
      expect(bodyOf(thing.strokes)).not.toBeNull()
      expect(kindOf(thing)).toBe('button')
    }
    expect(kindOf(add('rectangle', 'icon'))).toBe('icon')
    expect(kindName(add('square'), 'icon')).toBe('Shape')
  })

  it('can be made wider without moving their top left corner, also after resizing', () => {
    const thing = resize(add('rounded'), 1.5)
    const before = placeOf(thing)
    const after = placeOf(stretch(thing, 600, 100))
    expect([after.left, after.top]).toEqual([expect.closeTo(before.left), expect.closeTo(before.top)])
    expect(after.width).toBeCloseTo(600)
    expect(after.height).toBeCloseTo(100)
    expect(placeOf(stretchFrom(thing, -9000, 0)).width).toBeGreaterThan(20)
  })

  it('stay square or round', () => {
    expect([add('square'), add('circle'), add('rectangle'), add('rounded')].map(stretches)).toEqual([false, false, true, true])
  })

  it('take their edge along to another color', () => {
    const red = recolor(add('circle'), '#d9482b')
    expect([red.fill, red.strokes[0].color]).toEqual(['#d9482b', '#d9482b'])
  })

  it('become a drawing like any other once a part is rubbed out', () => {
    const [left] = eraseThings([add('rectangle')], [370, 250], [380, 350], 12)
    expect(readyOf(left)).toBeUndefined()
  })
})

describe('whether to show drawing tools', () => {
  it('does on tablets, and not on phones and laptops', () => {
    expect(isTablet({ touch: true, width: 744, height: 1133 })).toBe(true)
    expect(isTablet({ touch: true, width: 844, height: 390 })).toBe(false)
    expect(isTablet({ touch: false, width: 1440, height: 900 })).toBe(false)
  })
})
