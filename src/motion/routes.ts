import { distance, evenlySpaced, sizeOf, type Point } from '../shape/geometry'

export const PACES = { slow: 'Slow', normal: 'Normal', fast: 'Fast' }
export type Pace = keyof typeof PACES

/** The path that someone drew for a thing. The points say how far its middle is from its own place. */
export type Route = { points: Point[]; loops: boolean; pace: Pace }

const SPEED: Record<Pace, number> = { slow: 70, normal: 140, fast: 300 } // page units in a second
const SMALLEST = 24 // page units; anything less was a tap
const STEP = 14 // between two points
const MOST = 90 // points
const SMOOTHER = 3 // times

const round = (n: number) => Math.round(n * 10) / 10 + 0 // never -0

/** A hand trembles a little. Every point moves towards the middle of the two beside it. */
function smooth(points: Point[], loops: boolean): Point[] {
  const last = points.length - 1
  return points.map(([x, y], i): Point => {
    if (!loops && (i === 0 || i === last)) return [x, y]
    const [a, b] = [points[i === 0 ? last : i - 1], points[i === last ? 0 : i + 1]]
    return [(a[0] + 2 * x + b[0]) / 4, (a[1] + 2 * y + b[1]) / 4]
  })
}

const lengthOf = (points: Point[]) => points.slice(1).reduce((sum, point, i) => sum + distance(points[i], point), 0)

/**
 * Makes a path of a drawn line, and says where the thing starts on it: as near as it can be to where it was.
 * When the ends of the line nearly meet, such as in a circle or an infinity sign, it goes round and round.
 */
export function routeOf(drawn: Point[], from: Point, pace: Pace = 'normal'): { route: Route; start: Point } | null {
  const size = sizeOf(drawn)
  if (size < SMALLEST) return null
  const loops = distance(drawn[0], drawn.at(-1)!) < Math.max(40, size * 0.25)
  let points = evenlySpaced(drawn, Math.max(STEP, lengthOf(drawn) / MOST), loops)
  for (let n = 0; n < SMOOTHER; n++) points = smooth(points, loops)
  if (loops) {
    const near = points.reduce((best, point, i) => (distance(point, from) < distance(points[best], from) ? i : best), 0)
    points = [...points.slice(near), ...points.slice(0, near), points[near]]
  } else if (distance(points.at(-1)!, from) < distance(points[0], from)) points.reverse()
  const [start] = points
  return { start, route: { points: points.map(([x, y]) => [round(x - start[0]), round(y - start[1])]), loops, pace } }
}

/** A circle around a spot, as a path for something on it. */
export function circleAround([x, y]: Point, from: Point, pace: Pace = 'slow'): Route {
  const [dx, dy] = [from[0] - x, from[1] - y]
  const points = Array.from({ length: 49 }, (_, i): Point => {
    const a = (i / 48) * Math.PI * 2
    return [round(dx * Math.cos(a) - dy * Math.sin(a) - dx), round(dx * Math.sin(a) + dy * Math.cos(a) - dy)]
  })
  return { points, loops: true, pace }
}

/** What data-route says in the HTML. */
export function routeText({ points, loops, pace }: Route): string {
  const time = Math.max(900, Math.round((lengthOf(points) / SPEED[pace]) * 1000))
  return [loops ? 'loop' : 'back', time, ...points.map(([x, y]) => `${x},${y}`)].join(' ')
}

/** The same path on a slide where everything has another size. It takes as long as before. */
export const resizeRoute = (route: Route, by: number): Route => ({ ...route, points: route.points.map(([x, y]) => [round(x * by), round(y * by)]) })
