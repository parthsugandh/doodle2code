import { BufferGeometry, Float32BufferAttribute, ShapeUtils, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { brightness, mix } from '../draw/color'
import type { Point } from '../shape/geometry'
import { inwards, type Drawing, type Line } from './solidDrawing'
import type { SolidShape } from './solids'

/** The surfaces of the solids. A shape reaches from -1 to 1, before it is stretched to its own size. */

type Support = (n: Vector3, to: Vector3) => void

/**
 * A shape with soft edges. For every direction it takes the furthest corner of a sharp shape, and
 * goes a little further. `flats` are the directions of its flat sides, which have to stay flat.
 */
function softened(furthest: Support, soft: number, flats: Vector3[], poleUp: boolean): BufferGeometry {
  const [rows, columns] = [56, 112]
  const position: number[] = []
  const normal: number[] = []
  const index: number[] = []
  const [n, p] = [new Vector3(), new Vector3()]
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= columns; j++) {
      const a = (i / rows) * Math.PI
      const b = ((j % columns) / columns) * Math.PI * 2 // the last one meets the first exactly
      // Exactly 0 at both ends, where all columns meet. Math.sin(Math.PI) is not, and left the back open.
      const out = i === 0 || i === rows ? 0 : Math.sin(a)
      const [x, y, z] = [out * Math.cos(b), out * Math.sin(b), Math.cos(a)]
      if (poleUp) n.set(y, z, x)
      else n.set(x, y, z)
      furthest(n, p)
      p.addScaledVector(n, soft)
      position.push(p.x, p.y, p.z)
      const flat = flats.find((f) => f.dot(n) > FLAT)
      const { x: nx, y: ny, z: nz } = flat ?? n
      normal.push(nx, ny, nz)
      if (i === rows || j === columns) continue
      const at = i * (columns + 1) + j
      index.push(at, at + columns + 1, at + 1, at + 1, at + columns + 1, at + columns + 2)
    }
  }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('normal', new Float32BufferAttribute(normal, 3))
    .setIndex(index)
}

const FLAT = Math.cos((5 * Math.PI) / 180) // a little more than from one row to the next
const FLATS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
].map(([x, y, z]) => new Vector3(x, y, z))
const sign = (n: number) => (n < 0 ? -1 : 1)

/** Its corners, as a list. */
const cornersOf = (corners: Vector3[]): Support => (n, to) => {
  let best = -Infinity
  for (const corner of corners) {
    const far = corner.dot(n)
    if (far > best) {
      best = far
      to.copy(corner)
    }
  }
}

export type Size = { wide: number; tall: number; deep: number }
export const isBox = (shape: SolidShape) => shape === 'bar' || shape === 'pill' || shape === 'cube'
export const CUBE = 0.72 // a cube is smaller than its flat square, or its corners would stick out far

/** Boxes keep their soft edges at any size. The others are stretched. */
export function buildBox(shape: SolidShape, { wide, tall, deep }: Size): BufferGeometry {
  const small = Math.min(wide, tall)
  const soft = Math.min(shape === 'cube' ? 0.1 : 0.12, small * 0.3, deep * 0.6)
  const round = shape === 'pill' ? small - soft : shape === 'bar' ? Math.min(0.42, small - soft) : 0
  return softened(
    (n, to) => {
      const flat = Math.hypot(n.x, n.y) || 1
      to.set(
        sign(n.x) * (wide - soft - round) + (n.x / flat) * round,
        sign(n.y) * (tall - soft - round) + (n.y / flat) * round,
        sign(n.z) * (deep - soft),
      )
    },
    soft,
    FLATS,
    false,
  )
}

export function build(shape: SolidShape, fine = 1): BufferGeometry {
  if (shape === 'ball') return new SphereGeometry(0.98, 72 * fine, 48 * fine)
  if (shape === 'ring') return new TorusGeometry(0.7, 0.29, 40 * fine, 96 * fine)
  if (shape === 'pyramid') {
    const [soft, half, up, down] = [0.07, 0.8, 0.86, -0.66]
    const base = [-1, 1].flatMap((x) => [-1, 1].map((z) => new Vector3(x * half, down, z * half)))
    const slope = new Vector3(0, half, up - down).normalize()
    const slopes = [0, 1, 2, 3].map((i) => slope.clone().applyAxisAngle(new Vector3(0, 1, 0), (i * Math.PI) / 2))
    return softened(cornersOf([new Vector3(0, up, 0), ...base]), soft, [...slopes, FLATS[3]], true)
  }
  const [soft, radius, up, down] = shape === 'cone' ? [0.08, 0.78, 0.9, -0.76] : [0.08, 0.66, 0.74, -0.74]
  return softened(
    (n, to) => {
      const flat = Math.hypot(n.x, n.z)
      const [x, z] = flat > 1e-6 ? [n.x / flat, n.z / flat] : [0, 0]
      const onTop = shape === 'cone' ? up * n.y > radius * flat + down * n.y : n.y > 0
      const r = shape === 'cone' && onTop ? 0 : radius
      to.set(x * r, onTop ? up : down, z * r)
    },
    soft,
    [FLATS[2], FLATS[3]],
    true,
  )
}

// --- What you drew yourself ---

const CREASE = 0.6 // radians; a sharper corner than this stays a corner

const ROUNDS = 6 // steps from the side to the front

/** An outline with thickness and round edges, like a cookie cut from dough. */
export function cookie(outline: Point[], deep: number, rounds = ROUNDS): BufferGeometry {
  const edge = Math.min(0.09, deep * 0.6)
  const inner = inwards(outline, edge)
  // From the front, over the edge, along the side and to the back.
  const front = Array.from({ length: rounds + 1 }, (_, k) => {
    const angle = (1 - k / rounds) * (Math.PI / 2)
    return { inside: 1 - Math.cos(angle), z: deep - edge + edge * Math.sin(angle) }
  })
  const rings = [...front, ...front.map(({ inside, z }) => ({ inside, z: -z })).reverse()]
  const at = (i: number, { inside, z }: (typeof rings)[number]) => {
    const [a, b] = [outline[i % outline.length], inner[i % outline.length]]
    return [a[0] + (b[0] - a[0]) * inside, a[1] + (b[1] - a[1]) * inside, z]
  }
  const position: number[] = []
  const add = (...corners: number[][]) => position.push(...corners.flat())
  const left = ShapeUtils.isClockWise(outline.map(([x, y]) => new Vector2(x, y)))
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < outline.length; i++) {
      const [a, b, c, d] = [at(i, rings[k]), at(i + 1, rings[k]), at(i, rings[k + 1]), at(i + 1, rings[k + 1])]
      if (left) add(a, b, c, b, d, c)
      else add(a, c, b, b, c, d)
    }
  }
  for (const [a, b, c] of ShapeUtils.triangulateShape(inner.map(([x, y]) => new Vector2(x, y)), [])) {
    const [p, q, r] = [a, b, c].map((i) => inner[i])
    // Which way round a triangle goes says which side is its front.
    const flipped = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) < 0
    const [u, v] = flipped ? [r, q] : [q, r]
    add([...p, deep], [...u, deep], [...v, deep], [...p, -deep], [...v, -deep], [...u, -deep])
  }
  const geometry = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('uv', new Float32BufferAttribute(new Array((position.length / 3) * 2).fill(0), 2))
  geometry.computeVertexNormals()
  return toCreasedNormals(geometry, CREASE)
}

const AROUND = 14 // sides of a line

/** A line as round as icing from a bag. `flat` makes it as thick as you asked for. */
function icing({ points, closed, radius }: Line, front: number, flat: number, around: number): BufferGeometry[] {
  const balls = [...points]
  // Only where it turns sharply, and at its ends, does it need a ball to fill the gap.
  const isSharp = (i: number) => {
    const [a, b, c] = [points.at(i - 1)!, points[i], points[(i + 1) % points.length]]
    const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])
    return Math.cos(turn) < 0.94
  }
  const joints = balls.filter((_, i) => (!closed && (i === 0 || i === points.length - 1)) || isSharp(i))
  const all: BufferGeometry[] = joints.map(([x, y]) =>
    new SphereGeometry(radius, around, around - 4).scale(1, 1, flat).translate(x, y, front),
  )
  if (points.length < 2) return all

  const position: number[] = []
  const normal: number[] = []
  const index: number[] = []
  const uv: number[] = []
  const count = closed ? points.length + 1 : points.length
  for (let i = 0; i < count; i++) {
    const [x, y] = points[i % points.length]
    const before = closed || i > 0 ? points.at((i % points.length) - 1)! : points[0]
    const after = closed || i < points.length - 1 ? points[(i + 1) % points.length] : points[i]
    const long = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1
    const [across, up] = [-(after[1] - before[1]) / long, (after[0] - before[0]) / long]
    for (let j = 0; j <= around; j++) {
      const angle = (j / around) * Math.PI * 2
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      position.push(x + across * c * radius, y + up * c * radius, front + s * radius * flat)
      const size = Math.hypot(c, s / flat)
      normal.push((across * c) / size, (up * c) / size, s / flat / size)
      uv.push(0, 0)
      if (i === count - 1 || j === around) continue
      const at = i * (around + 1) + j
      index.push(at, at + 1, at + around + 1, at + 1, at + around + 2, at + around + 1)
    }
  }
  const tube = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('normal', new Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2))
    .setIndex(index)
  return [...all, tube]
}

/** One piece for every color. Null is the color of the whole thing. */
export type Piece = { geometry: BufferGeometry; color: string | null }

/** `small` is for one of many, which needs less detail. */
export function buildDrawing({ parts, lines }: Drawing, deep: number, color: string, small = false): Piece[] {
  const pieces: Piece[] = []
  if (parts.length > 0) pieces.push({ geometry: mergeGeometries(parts.map((outline) => cookie(outline, deep, small ? 2 : ROUNDS))), color: null })
  const colorOf = (line: Line) => {
    const same = line.color === color
    if (parts.length === 0) return line.color === lines[0].color ? null : line.color
    // Eyes in the same color as the face would not be there.
    if (line.inside && same) return mix(color, brightness(color) > 0.25 ? '#000000' : '#ffffff', 0.6)
    return same ? null : line.color
  }
  for (const own of new Set(lines.map(colorOf))) {
    const geometry = mergeGeometries(
      lines
        .filter((line) => colorOf(line) === own)
        .flatMap((line) => icing(line, line.inside ? deep : 0, parts.length > 0 ? 1 : deep / line.radius, small ? 7 : AROUND)),
    )
    pieces.push({ geometry, color: own })
  }
  return pieces
}
