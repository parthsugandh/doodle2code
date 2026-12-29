import { describe, expect, it } from 'vitest'
import { createReady } from './readyShapes'
import { canWrap, createSolid, flatten, SOLIDS, solidify, withWrap, wrapWords, type ReadySolid } from './solids'
import { courseOf, spread, type Way } from './wrapping'

const SIZE = { wide: 1, tall: 1, deep: 1 }
const shapes = [...(Object.keys(SOLIDS) as ReadySolid[]), 'own' as const]

describe('words around a solid', () => {
  it('fit a whole number of times and never run into each other', () => {
    for (const shape of shapes) {
      for (const way of ['around', 'all'] as Way[]) {
        for (const long of [0.4, 4, 22]) {
          for (const size of [0.3, 1, 2.2]) {
            const course = courseOf(shape, SIZE)
            const { letter, every } = spread(course, { way, size }, long, 0.7)
            const times = course.way / every
            expect(times).toBeCloseTo(Math.round(times))
            expect(every).toBeGreaterThanOrEqual(letter * (long + 0.7) - 1e-6)
          }
        }
      }
    }
  })

  it('show once on the front, however long they are', () => {
    for (const shape of shapes) {
      const course = courseOf(shape, SIZE)
      for (const long of [2, 22]) {
        const { letter, every } = spread(course, { way: 'once' }, long, 0.7)
        expect(letter * long).toBeLessThanOrEqual(course.front + 1e-6)
        expect(every).toBe(course.way)
      }
    }
  })

  it('go up and down, and a cone has less room near its tip', () => {
    const at = (high: number) => spread(courseOf('cone', SIZE, high), { way: 'around', high }, 4, 0.7)
    expect(at(1).at).toBeGreaterThan(at(-1).at)
    expect(courseOf('cone', SIZE, 1).way).toBeLessThan(courseOf('cone', SIZE, -1).way)
  })

  it('stay when it gets another shape, and are gone when it is flat', () => {
    const ball = withWrap(wrapWords(createSolid('ball', '#122ef1', 's', [0, 0]), 'around'), { size: 1.5 })
    expect(solidify(ball, 'cone').solid!.wrap).toEqual({ way: 'around', size: 1.5 })
    expect(wrapWords(ball, 'all').solid!.wrap).toEqual({ way: 'all', size: 1.5 })
    expect(wrapWords(ball, null).solid!.wrap).toBeUndefined()
    expect(flatten(ball).solid).toBeUndefined()
  })

  it('start with words that suit it, and keep yours', () => {
    const ball = createSolid('ball', '#122ef1', 's', [0, 0])
    expect(wrapWords(ball, 'around').words).toBe('Your words')
    expect(wrapWords({ ...ball, words: 'Mine' }, 'around').words).toBe('Mine')
    expect(wrapWords(createSolid('bar', '#122ef1', 's', [0, 0]), 'around').words).toBe('Button')
    expect(canWrap(ball)).toBe(true)
    expect(canWrap(createReady('circle', 'icon', '#122ef1', 's', [0, 0]))).toBe(false)
  })
})
