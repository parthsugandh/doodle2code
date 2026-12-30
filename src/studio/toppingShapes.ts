import {
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three'
import { chance } from '../mosaic/chance'
import type { Point } from '../shape/geometry'
import type { Drawing } from './solidDrawing'
import { buildDrawing, cookie, CUBE, type Piece, type Size } from './solidShapes'
import type { SolidShape } from './solids'
import { colorsOf, isFrontal, type Bit, type Topping } from './toppings'

/** Icing and sprinkles: what they look like, and where they land on a solid. */

type Triple = [x: number, y: number, z: number]

// --- Where the icing ends ---

export const ICING = 0.05 // how thick it is
const ROUND = 0.075 // how far from its end it is that thick

/** How far up a spot is from the wavy end of the icing. Below zero there is none. */
function edgeOf(shape: SolidShape, { wide, tall, deep }: Size): (at: Triple) => number {
  // The tip of a cone is thin, so it has room for fewer waves.
  const [one, two, three] = shape === 'cone' ? [3, 5, 8] : [6, 11, 17]
  const around = (a: number) => 0.55 * Math.sin(one * a + 0.6) + 0.3 * Math.sin(two * a + 2) + 0.15 * Math.sin(three * a)
  // Straight sides have no angle to follow, so there the waves go along them.
  const along = (a: number, b: number) => 0.5 * (Math.sin(7 * a + 1.4 * Math.sin(3 * b)) + Math.sin(7.6 * b + 1 + 1.2 * Math.sin(2.6 * a)))
  if (shape === 'ring') {
    return ([x, y, z]) => {
      const outside = Math.hypot(x / wide, y / tall) > 0.7
      return z - deep * (0.02 + 0.085 * around(Math.atan2(y, x) + (outside ? 0 : 2.1)))
    }
  }
  if (isFrontal(shape)) return ([x, y, z]) => z - deep * 0.1 - Math.min(0.1, deep * 0.4) * along(x, y)
  if (shape === 'cube') return ([x, y, z]) => y - tall * CUBE * 0.38 - 0.13 * along(x, z)
  if (shape === 'pyramid') return ([x, y, z]) => y - tall * 0.1 - 0.11 * along(x * 1.3, z * 1.3)
  const [level, waves] = shape === 'ball' ? [0.16, 0.13] : shape === 'cone' ? [0.12, 0.13] : [0.34, 0.15]
  return ([x, y, z]) => y - tall * level - waves * around(Math.atan2(x / wide, z / deep))
}

/** How high the icing is there: round at its end, and a little inside the solid where it stops. */
const heightAt = (above: number) =>
  above <= 0 ? Math.max(-0.02, above) : ICING * Math.sqrt(1 - (1 - Math.min(1, above / ROUND)) ** 2)

// --- Icing ---

const FINE = 0.045 // no side of a triangle is longer, near the end of the icing

const MOST_CUTS = 16 // boxes have triangles without any width, and those never get small enough

/** A direction for every corner, the same for corners in the same spot. Otherwise the icing would tear there. */
function smoothNormals(position: ArrayLike<number>): Float32Array {
  const spots = new Map<number, number>()
  const which = new Uint32Array(position.length / 3)
  const step = (n: number) => Math.round((n + 8) * 4096)
  for (let i = 0; i < which.length; i++) {
    const name = (step(position[i * 3]) * 131072 + step(position[i * 3 + 1])) * 131072 + step(position[i * 3 + 2])
    let spot = spots.get(name)
    if (spot === undefined) spots.set(name, (spot = spots.size))
    which[i] = spot
  }
  const sums = new Float64Array(spots.size * 3)
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]
  for (let i = 0; i < which.length; i += 3) {
    a.fromArray(position, i * 3)
    b.fromArray(position, i * 3 + 3).sub(a)
    c.fromArray(position, i * 3 + 6).sub(a)
    b.cross(c)
    for (let k = i; k < i + 3; k++) {
      sums[which[k] * 3] += b.x
      sums[which[k] * 3 + 1] += b.y
      sums[which[k] * 3 + 2] += b.z
    }
  }
  const normal = new Float32Array(position.length)
  for (let i = 0; i < which.length; i++) a.fromArray(sums, which[i] * 3).normalize().toArray(normal, i * 3)
  return normal
}

type Corner = { at: Triple; n: Triple; above: number }

/** The surface of a solid, a little thicker, and only as far as the icing runs. `stretch` is how its own size is reached. */
export function iced(base: BufferGeometry, shape: SolidShape, size: Size, stretch: Vector3): BufferGeometry {
  const edge = edgeOf(shape, size)
  const flat = base.index ? base.toNonIndexed() : base.clone()
  const position = flat.scale(...stretch.toArray()).getAttribute('position').array
  const normal = smoothNormals(position)
  const out: number[] = []

  const put = ({ at, n, above }: Corner) => {
    const far = heightAt(above)
    out.push(at[0] + n[0] * far, at[1] + n[1] * far, at[2] + n[2] * far)
  }
  const middle = (a: Corner, b: Corner): Corner => {
    const at = a.at.map((d, i) => (d + b.at[i]) / 2) as Triple
    const n = a.n.map((d, i) => (d + b.n[i]) / 2) as Triple
    const long = Math.hypot(...n) || 1
    return { at, n: n.map((d) => d / long) as Triple, above: edge(at) }
  }
  // Whether a side is cut only depends on that side, so its neighbor cuts it too and nothing tears.
  const toCut = (a: Corner, b: Corner) => {
    if (Math.max(a.above, b.above) < -0.03 || Math.min(a.above, b.above) > ROUND * 1.2) return 0
    const long = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1], a.at[2] - b.at[2])
    return long > FINE ? long : 0
  }
  const add = (a: Corner, b: Corner, c: Corner, cuts = 0): void => {
    const sides = [toCut(a, b), toCut(b, c), toCut(c, a)]
    const longest = Math.max(...sides)
    if (longest === 0 || cuts === MOST_CUTS) {
      if (Math.max(a.above, b.above, c.above) < -0.03) return
      return [a, b, c].forEach(put)
    }
    const [p, q, r] = sides[0] === longest ? [a, b, c] : sides[1] === longest ? [b, c, a] : [c, a, b]
    const m = middle(p, q)
    add(p, m, r, cuts + 1)
    add(m, q, r, cuts + 1)
  }
  const corner = (i: number): Corner => {
    const at: Triple = [position[i], position[i + 1], position[i + 2]]
    return { at, n: [normal[i], normal[i + 1], normal[i + 2]], above: edge(at) }
  }
  for (let i = 0; i < position.length; i += 9) add(corner(i), corner(i + 3), corner(i + 6))
  flat.dispose()

  const geometry = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(out, 3))
    .setAttribute('normal', new Float32BufferAttribute(smoothNormals(out), 3))
    .setAttribute('uv', new Float32BufferAttribute(new Float32Array((out.length / 3) * 2), 2))
  // It is stretched together with the solid under it.
  return geometry.scale(1 / stretch.x, 1 / stretch.y, 1 / stretch.z)
}

// --- One small thing ---

const ringOf = (count: number, far: (i: number) => number): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = Math.PI / 2 + (i / count) * Math.PI * 2
    return [Math.cos(angle) * far(i), Math.sin(angle) * far(i)]
  })

const OUTLINES = {
  stars: ringOf(10, (i) => (i % 2 ? 0.5 : 1)),
  hearts: Array.from({ length: 28 }, (_, i): Point => {
    const t = (i / 28) * Math.PI * 2
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    return [(16 * Math.sin(t) ** 3) / 16, (y + 2.5) / 16]
  }),
  flowers: ringOf(40, (i) => 0.72 + 0.28 * Math.cos((i / 40) * Math.PI * 10)),
  cubes: [[-1, -1], [1, -1], [1, 1], [-1, 1]] as Point[],
}

/** How many there usually are on a square unit. */
const CROWD: Record<Bit, number> = {
  sprinkles: 19, pearls: 17, chips: 9, confetti: 15, stars: 9, hearts: 9, flowers: 7, cubes: 8, own: 5,
}
const OWN_SIZE = 0.16 // half of the longest side of your own drawing
const MOST = 420
const TRIANGLES = 260_000 // more than this turns less smoothly on an older iPad

const INK = '#14161c'

/** A line or outline with only the points that you would miss at this size. */
function fewer(points: Point[], closed: boolean): Point[] {
  const thin = (from: number, to: number): Point[] => {
    const [a, b] = [points[from], points[to % points.length]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    let [most, at] = [0.03, -1]
    for (let i = from + 1; i < to; i++) {
      const [x, y] = [points[i][0] - a[0], points[i][1] - a[1]]
      const off = long > 0.03 ? Math.abs((b[0] - a[0]) * y - (b[1] - a[1]) * x) / long : Math.hypot(x, y)
      if (off > most) [most, at] = [off, i]
    }
    return at < 0 ? [a] : [...thin(from, at), ...thin(at, to)]
  }
  return closed ? thin(0, points.length) : [...thin(0, points.length - 1), points.at(-1)!]
}

/** The small things, lying on z = 0. The outside of the solid is under them. */
function madeOf(bit: Bit, own: Drawing | null, color: string): Piece[] {
  const one = (geometry: BufferGeometry): Piece[] => [{ geometry, color: null }]
  if (bit === 'sprinkles') return one(new CapsuleGeometry(0.027, 0.115, 4, 9).rotateZ(Math.PI / 2).translate(0, 0, 0.017))
  if (bit === 'pearls') return one(new SphereGeometry(0.05, 16, 12).translate(0, 0, 0.028))
  if (bit === 'confetti') return one(new CylinderGeometry(0.06, 0.06, 0.016, 20).rotateX(Math.PI / 2).translate(0, 0, 0.006))
  if (bit === 'chips') {
    const side = [[0.001, 0], [0.066, 0], [0.076, 0.012], [0.074, 0.028], [0.058, 0.048], [0.034, 0.066], [0.016, 0.082], [0.008, 0.096], [0.001, 0.1]]
    return one(new LatheGeometry(side.map(([x, y]) => new Vector2(x, y)), 18).rotateX(Math.PI / 2))
  }
  if (bit === 'own') {
    if (!own) return []
    const deep = Math.min(0.3, own.deep)
    // As it was drawn, only flatter and with fewer points.
    const plain: Drawing = {
      ...own,
      parts: own.parts.map((outline) => fewer(outline, true)),
      lines: own.lines.map((line) => ({ ...line, points: fewer(line.points, line.closed) })),
    }
    const pieces = buildDrawing(plain, deep, color, true)
    const reach = Math.max(
      ...pieces.flatMap(({ geometry }) => {
        geometry.computeBoundingBox()
        const { min, max } = geometry.boundingBox!
        return [-min.x, max.x, -min.y, max.y]
      }),
    )
    const size = OWN_SIZE / reach
    return pieces.map(({ geometry, color }) => ({ geometry: geometry.translate(0, 0, deep * 0.8).scale(size, size, size), color }))
  }
  const [size, deep] = bit === 'cubes' ? [0.055, 1] : bit === 'flowers' ? [0.1, 0.24] : [0.09, 0.3]
  return one(cookie(OUTLINES[bit], deep, 3).translate(0, 0, deep * 0.8).scale(size, size, size))
}

const made = new Map<string, Piece[]>()
function piecesFor(bit: Bit, own: Drawing | null, color: string) {
  const name = bit === 'own' ? `${own?.id} ${color}` : bit
  let pieces = made.get(name)
  if (!pieces) made.set(name, (pieces = madeOf(bit, own, color)))
  return pieces
}

// --- Where they land ---

type Spot = { at: Vector3; n: Vector3 }
const TRIES = 1500

/** Spots all over a surface, or on its top. Each next one is where there is most room, so any first part is spread well. */
export function spotsOn(base: BufferGeometry, shape: SolidShape, size: Size, stretch: Vector3, top: boolean) {
  const flat = base.index ? base.toNonIndexed() : base.clone()
  flat.scale(...stretch.toArray())
  const [position, normal] = [flat.getAttribute('position').array, flat.getAttribute('normal').array]
  const edge = edgeOf(shape, size)
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]
  let area = 0
  const upTo: number[] = [] // how much of the surface comes before the end of each triangle
  for (let i = 0; i < position.length; i += 9) {
    a.fromArray(position, i)
    b.fromArray(position, i + 3).sub(a)
    c.fromArray(position, i + 6).sub(a)
    area += b.cross(c).length() / 2
    upTo.push(area)
  }
  const found: Spot[] = []
  for (let k = 0; k < TRIES; k++) {
    const goal = chance(k * 4) * area
    let [low, high] = [0, upTo.length - 1]
    while (low < high) {
      const half = (low + high) >> 1
      if (upTo[half] < goal) low = half + 1
      else high = half
    }
    let [u, v] = [chance(k * 4 + 1), chance(k * 4 + 2)]
    if (u + v > 1) [u, v] = [1 - u, 1 - v]
    const mix = (from: ArrayLike<number>) =>
      a.fromArray(from, low * 9).multiplyScalar(1 - u - v)
        .add(b.fromArray(from, low * 9 + 3).multiplyScalar(u))
        .add(c.fromArray(from, low * 9 + 6).multiplyScalar(v))
        .clone()
    const at = mix(position)
    if (!top || edge(at.toArray()) > ROUND) found.push({ at, n: mix(normal).normalize() })
  }
  flat.dispose()

  const sorted: Spot[] = []
  const room = found.map(() => Infinity)
  let next = 0
  while (sorted.length < Math.min(MOST, found.length * 0.7)) {
    const spot = found[next]
    sorted.push(spot)
    let most = -1
    for (let i = 0; i < found.length; i++) {
      room[i] = Math.min(room[i], found[i].at.distanceToSquared(spot.at))
      if (room[i] > most) [most, next] = [room[i], i]
    }
  }
  return { spots: sorted, area: (area * found.length) / TRIES, edge }
}
type Spots = ReturnType<typeof spotsOn>

/** Says where nothing may lie, because there are words. The name is for knowing when that changes. */
export type Free = { name: string; taken: (at: Vector3, n: Vector3, room: number) => boolean }

const RANDOM_TURN: Bit[] = ['sprinkles', 'confetti', 'cubes', 'chips', 'pearls', 'flowers']

/** All small things at once: one piece of geometry, in many places. */
export function scatter({ spots, area, edge }: Spots, topping: Topping, own: Drawing | null, drawing: Drawing | null, front: number, free: Free | null): InstancedMesh[] {
  const { bit, amount = 1, size = 1, icing } = topping
  if (!bit) return []
  const colors = colorsOf(topping) ?? [INK]
  const pieces = piecesFor(bit, own, colors[0])
  const heavy = pieces.reduce((sum, { geometry: g }) => sum + (g.index ? g.index.count : g.getAttribute('position').count) / 3, 1)
  const many = Math.max(1, Math.round(Math.min(spots.length, area * CROWD[bit] * amount, TRIANGLES / heavy)))
  const room = (bit === 'own' ? OWN_SIZE : 0.08) * size
  const onLine = ({ at }: Spot) =>
    at.z > front * 0.5 &&
    drawing!.lines.some((l) => l.inside && l.points.some(([x, y]) => Math.hypot(x - at.x, y - at.y) < l.radius + room))

  const [matrix, right, up, side] = [new Matrix4(), new Vector3(), new Vector3(), new Vector3()]
  const all = spots
    .slice(0, many)
    .map((spot, i) => ({ spot, i }))
    .filter(({ spot }) => !free?.taken(spot.at, spot.n, room) && !(drawing && onLine(spot)))
    .map(({ spot: { at, n }, i }) => {
      // Upright, as you see it from the front, and then turned a bit so that it looks strewn.
      up.set(0, 1, 0)
      if (Math.abs(n.y) > 0.92) up.set(0, 0, -Math.sign(n.y))
      right.crossVectors(up, n).normalize()
      up.crossVectors(n, right)
      const turn = RANDOM_TURN.includes(bit) ? chance(i + 0.3) * Math.PI * 2 : (chance(i + 0.3) - 0.5) * 0.9
      side.copy(right).multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn))
      up.crossVectors(n, side)
      const big = size * (0.88 + 0.24 * chance(i + 0.7))
      matrix.makeBasis(side, up, n).scale(new Vector3(big, big, big))
      const lift = icing ? Math.max(0, heightAt(edge(at.toArray()))) : 0
      matrix.setPosition(at.x + n.x * lift, at.y + n.y * lift, at.z + n.z * lift)
      return { matrix: matrix.clone(), color: colors[Math.floor(chance(i + 0.1) * colors.length)] }
    })
  return pieces.map((piece) => {
    const mesh = new InstancedMesh(piece.geometry, undefined, all.length)
    all.forEach((one, i) => {
      mesh.setMatrixAt(i, one.matrix)
      mesh.setColorAt(i, new Color(piece.color ?? one.color))
    })
    mesh.frustumCulled = false // it is always in view, and this saves measuring it
    return mesh
  })
}
