import { describe, expect, it } from 'vitest'
import { arrowPath } from './arrow'

describe('the arrow you pull out', () => {
  it('has a head that points the way it goes', () => {
    const { line, head } = arrowPath([[0, 0], [50, 0], [100, 0]])
    expect(line).toMatch(/^M0.0 0.0.*L100.0 0.0$/)
    const [[x1, y1], tip, [x2, y2]] = head.slice(1).split('L').map((p) => p.split(' ').map(Number))
    expect(tip).toEqual([100, 0])
    expect(x1).toBeLessThan(100)
    expect(x2).toBe(x1)
    expect(y1).toBe(-y2)
  })

  it('has no head until it is long enough', () => {
    expect(arrowPath([[0, 0], [4, 0]]).head).toBe('')
  })
})
