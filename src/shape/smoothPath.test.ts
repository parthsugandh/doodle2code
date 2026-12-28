import { describe, expect, it } from 'vitest'
import { distance, type Point } from './geometry'
import { BOX, handDrawn, lines, oval, STAR } from './handDrawn'
import { readShape } from './readShape'
import { smoothPath } from './smoothPath'

type Curve = [Point, Point, Point, Point]

function curvesOf(path: string): Curve[] {
  const n = [...path.matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]))
  const curves: Curve[] = []
  let start: Point = [n[0], n[1]]
  for (let i = 2; i + 5 < n.length; i += 6) {
    const end: Point = [n[i + 4], n[i + 5]]
    curves.push([start, [n[i], n[i + 1]], [n[i + 2], n[i + 3]], end])
    start = end
  }
  return curves
}

function pointsOn(curves: Curve[]): Point[] {
  return curves.flatMap(([a, b, c, d]) =>
    Array.from({ length: 20 }, (_, i): Point => {
      const t = i / 20
      const u = 1 - t
      const mix = (k: 0 | 1) =>
        u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]
      return [mix(0), mix(1)]
    }),
  )
}

/** The farthest the smoothed line gets from what was drawn. */
function drift(path: string, drawn: Point[]) {
  return Math.max(
    ...pointsOn(curvesOf(path)).map((p) => Math.min(...drawn.map((q) => distance(p, q)))),
  )
}

const shapes: [string, Point[]][] = [
  ['oval', oval(100, 55, 0, 1.05, 0.3)],
  ['box', lines(BOX)],
  ['star', lines(STAR)],
  ['C', oval(80, 90, 0.12, 0.88)],
]

describe('smoothPath', () => {
  it.each(shapes)('stays close to a hand-drawn %s', (_, outline) => {
    const drawn = handDrawn(outline)
    const shape = readShape(drawn)!
    const flat = drawn.map(([x, y]): Point => [x, y])
    expect(drift(smoothPath(shape, 0), flat)).toBeLessThan(shape.size * 0.02)
    expect(drift(smoothPath(shape, 0.4), flat)).toBeLessThan(shape.size * 0.035)
    expect(drift(smoothPath(shape, 1), flat)).toBeLessThan(shape.size * 0.09)
  })

  it('uses fewer curves as smoothness goes up', () => {
    const blob = Array.from({ length: 200 }, (_, i): Point => {
      const a = (i / 199) * 2 * Math.PI
      const r = 100 + 9 * Math.sin(a * 5)
      return [200 + r * Math.cos(a), 200 + r * Math.sin(a)]
    })
    const shape = readShape(handDrawn(blob))!
    const count = (s: number) => curvesOf(smoothPath(shape, s)).length
    expect(count(1)).toBeLessThan(count(0))
  })

  it('keeps every corner of a star, however smooth', () => {
    const shape = readShape(handDrawn(lines(STAR)))!
    const ends = curvesOf(smoothPath(shape, 1)).map((c) => c[3])
    for (const i of shape.corners) {
      expect(Math.min(...ends.map((e) => distance(e, shape.points[i])))).toBeLessThan(0.1)
    }
  })

  it('joins a closed curve without a kink', () => {
    for (const smoothness of [0, 0.5, 1]) {
      const curves = curvesOf(smoothPath(readShape(handDrawn(oval(100, 60, 0, 1.04)))!, smoothness))
      const first = curves[0]
      const last = curves[curves.length - 1]
      expect(distance(first[0], last[3])).toBeLessThan(0.1)
      const out = Math.atan2(first[1][1] - first[0][1], first[1][0] - first[0][0])
      const into = Math.atan2(last[3][1] - last[2][1], last[3][0] - last[2][0])
      expect(Math.cos(out - into)).toBeGreaterThan(0.999)
    }
  })

  it('closes closed shapes only', () => {
    expect(smoothPath(readShape(handDrawn(lines(BOX)))!, 0.4)).toMatch(/Z$/)
    expect(smoothPath(readShape(handDrawn(oval(80, 90, 0.12, 0.88)))!, 0.4)).not.toMatch(/Z/)
  })

  it('never writes a broken path', () => {
    const awkward: Point[][] = [
      [[0, 0], [100, 0]],
      [[0, 0], [100, 0], [0, 0]],
      [[0, 0], [0, 0], [50, 50], [50, 50], [0, 60]],
      lines([[0, 0], [60, 0], [0, 6], [60, 12], [0, 18], [60, 24]]),
    ]
    for (const outline of awkward) {
      const shape = readShape(outline.map(([x, y]) => [x, y, 0.5]))!
      for (const s of [0, 0.5, 1]) {
        expect(smoothPath(shape, s)).toMatch(/^M[-\d., C]+Z?$/)
      }
    }
  })
})
