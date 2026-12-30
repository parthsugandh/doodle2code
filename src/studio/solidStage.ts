import {
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  FrontSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShapeUtils,
  SphereGeometry,
  type Texture,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { brightness, mix } from '../draw/color'
import type { Point } from '../shape/geometry'
import { inwards, type Drawing, type Line } from './solidDrawing'
import type { SolidShape } from './solids'
import type { Look } from './things'
import type { Turn } from './turning'
import type { Wrap } from './wrapping'
import { fetchLetters, forgetLetters, takesWords, write } from './wrapShader'

/**
 * Draws the solids. This file and Three.js are only loaded once there is a solid to draw.
 * A browser allows few 3D canvases at once, so there is one, out of sight. Each solid is drawn on
 * it in turn, and copied to its own plain canvas on the page.
 */

/** Sizes are half of what they measure, in units. Most solids reach from -1 to 1. */
export type Spec = {
  shape: SolidShape
  wide: number
  tall: number
  deep: number
  drawing: Drawing | null // when the shape is your own
  color: string // when nobody touches it
  look: Look
  wrap: Wrap | null // when its words bend with it
  turn: Turn
  moves: 'no' | 'once' | 'always' | 'sways' | 'follows'
  unit: number // one unit, in CSS pixels
  detail: number // how many times more pixels than that
  pushes: number // how much of its thickness it loses while you press it
}

type Actor = {
  spec: Spec
  canvas: HTMLCanvasElement
  words: HTMLElement | null // on the front, or what to wrap around it
  body: Element | null // what gets pressed
  inSight: boolean
  began: number
  until: number // keeps drawing until then, while its color changes
  push: number // 0 to 1
  lean: [number, number]
  aim: [number, number]
}

const MOST_PIXELS = 1100
const AT_ONCE = 6 // more moving solids than this take turns
const ROUND_TRIP = 14000 // ms
const ONCE = 1500
const SETTLES = 420

const actors = new Set<Actor>()
const still = matchMedia('(prefers-reduced-motion: reduce)')
let frame = 0
let first = 0 // who goes first when they take turns

// --- What they are made of ---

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

type Size = { wide: number; tall: number; deep: number }
const isBox = (shape: SolidShape) => shape === 'bar' || shape === 'pill' || shape === 'cube'
const CUBE = 0.72 // a cube is smaller than its flat square, or its corners would stick out far

/** Boxes keep their soft edges at any size. The others are stretched. */
function buildBox(shape: SolidShape, { wide, tall, deep }: Size): BufferGeometry {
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

function build(shape: SolidShape): BufferGeometry {
  if (shape === 'ball') return new SphereGeometry(0.98, 72, 48)
  if (shape === 'ring') return new TorusGeometry(0.7, 0.29, 40, 96)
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
function cookie(outline: Point[], deep: number): BufferGeometry {
  const edge = Math.min(0.09, deep * 0.6)
  const inner = inwards(outline, edge)
  // From the front, over the edge, along the side and to the back.
  const front = Array.from({ length: ROUNDS + 1 }, (_, k) => {
    const angle = (1 - k / ROUNDS) * (Math.PI / 2)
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
function icing({ points, closed, radius }: Line, front: number, flat: number): BufferGeometry[] {
  const balls = [...points]
  // Only where it turns sharply, and at its ends, does it need a ball to fill the gap.
  const isSharp = (i: number) => {
    const [a, b, c] = [points.at(i - 1)!, points[i], points[(i + 1) % points.length]]
    const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])
    return Math.cos(turn) < 0.94
  }
  const joints = balls.filter((_, i) => (!closed && (i === 0 || i === points.length - 1)) || isSharp(i))
  const all: BufferGeometry[] = joints.map(([x, y]) =>
    new SphereGeometry(radius, AROUND, 10).scale(1, 1, flat).translate(x, y, front),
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
    for (let j = 0; j <= AROUND; j++) {
      const angle = (j / AROUND) * Math.PI * 2
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      position.push(x + across * c * radius, y + up * c * radius, front + s * radius * flat)
      const size = Math.hypot(c, s / flat)
      normal.push((across * c) / size, (up * c) / size, s / flat / size)
      uv.push(0, 0)
      if (i === count - 1 || j === AROUND) continue
      const at = i * (AROUND + 1) + j
      index.push(at, at + 1, at + AROUND + 1, at + 1, at + AROUND + 2, at + AROUND + 1)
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
type Piece = { geometry: BufferGeometry; color: string | null }

function buildDrawing({ parts, lines }: Drawing, deep: number, color: string): Piece[] {
  const pieces: Piece[] = []
  if (parts.length > 0) pieces.push({ geometry: mergeGeometries(parts.map((outline) => cookie(outline, deep))), color: null })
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
        .flatMap((line) => icing(line, line.inside ? deep : 0, parts.length > 0 ? 1 : deep / line.radius)),
    )
    pieces.push({ geometry, color: own })
  }
  return pieces
}

/** The flat front that words lie on, or null when they just float in front. */
const frontOf = ({ shape, deep }: Spec) => (shape === 'own' || isBox(shape) ? deep : null)

/** The furthest it reaches from its middle, however it is turned. */
function reachOf({ shape, wide, tall, deep }: Spec) {
  if (shape === 'cube') return Math.hypot(wide * CUBE, tall * CUBE, deep) * 1.02
  if (shape === 'own' || isBox(shape)) return Math.hypot(wide, tall, deep)
  if (shape === 'ball' || shape === 'ring') return Math.max(wide, tall, deep) * 1.02
  if (shape === 'pyramid') return Math.hypot(wide * 0.8, tall * 0.8, deep * 0.8)
  return Math.hypot(Math.max(wide, deep) * 0.8, tall * 0.9)
}

const FAR = 5 // how far away you stand, in times its own size

const shapes = new Map<string, Piece[]>()
function piecesOf(spec: Spec): Piece[] {
  const { shape, wide, tall, deep, drawing, color } = spec
  const size = [wide, tall, deep].map((n) => n.toFixed(2)).join(' ')
  const name = drawing ? `${drawing.id} ${deep.toFixed(2)} ${color}` : isBox(shape) ? `${shape} ${size}` : shape
  let pieces = shapes.get(name)
  if (!pieces) {
    // While you stretch a bar there is a new one every time.
    if (shapes.size > 40) {
      for (const { geometry } of [...shapes.values()].flat()) geometry.dispose()
      shapes.clear()
    }
    const scale = shape === 'cube' ? CUBE : 1
    pieces = drawing
      ? buildDrawing(drawing, deep, color)
      : [{ geometry: isBox(shape) ? buildBox(shape, { wide: wide * scale, tall: tall * scale, deep }) : build(shape), color: null }]
    shapes.set(name, pieces)
  }
  return pieces
}

function surfaceOf(look: Look, bright: Texture) {
  const material = new MeshPhysicalMaterial({ emissiveIntensity: 0, side: look === 'glass' ? DoubleSide : FrontSide })
  const is = {
    puffy: { roughness: 0.4, specularIntensity: 0.4, clearcoat: 0.38, clearcoatRoughness: 0.14 },
    flat: { roughness: 0.9, specularIntensity: 0.3 },
    soft: { roughness: 1, specularIntensity: 0, sheen: 1, sheenRoughness: 0.35, sheenColor: '#ffffff', envMapIntensity: 1.5, emissiveIntensity: 0.22 },
    glass: { roughness: 0.04, transparent: true, opacity: 0.42, clearcoat: 1, envMapIntensity: 2 },
    metal: { metalness: 1, roughness: 0.3, envMapIntensity: 0.62 },
    neon: { roughness: 0.35, specularIntensity: 0.5, emissiveIntensity: 1 },
  }[look]
  material.setValues(is)
  if (look === 'metal') material.envMap = bright
  return material
}

// --- The one 3D canvas ---

type Stage = { renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera; solid: Group; bright: Texture }
let stage: Stage | null = null
const surfaces = new Map<string, MeshPhysicalMaterial>() // by look and color

/** Some browsers cannot, or are not allowed to. */
export function can3D(): boolean {
  try {
    getStage()
    return true
  } catch {
    return false
  }
}

function getStage(): Stage {
  if (stage) return stage
  const renderer = new WebGLRenderer({ alpha: true, antialias: true })
  renderer.toneMapping = NeutralToneMapping // made to keep the colors you picked
  const scene = new Scene()
  const rooms = new PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = rooms.fromScene(room, 0.04).texture
  // Metal shows what is around it, so there it gets a big window behind you to reflect.
  const pane = new Mesh(new PlaneGeometry(26, 16), new MeshBasicMaterial({ color: new Color(2.4, 2.4, 2.5), side: DoubleSide }))
  pane.position.set(-3, 5, 13)
  room.add(pane)
  const bright = rooms.fromScene(room, 0.05).texture
  forgetLetters()
  surfaces.clear() // they belonged to the canvas before this one
  scene.environmentIntensity = 0.4
  rooms.dispose()
  const sun = new DirectionalLight('#fff', 2.2) // from the top left, like the other looks
  sun.position.set(-3, 5, 5)
  const solid = new Group()
  scene.add(sun, solid)
  // An iPad may take the 3D canvas away while you are in another app.
  renderer.domElement.addEventListener('webglcontextlost', () => {
    if (stage?.renderer !== renderer) return
    stage = null
    setTimeout(() => {
      try {
        for (const actor of actors) draw(actor, performance.now())
      } catch {
        // What was drawn before is still there.
      }
    }, 300)
  })
  stage = { renderer, scene, camera: new PerspectiveCamera(), solid, bright }
  return stage
}

const wave = (t: number) => Math.sin(t * Math.PI * 2)
const smooth = (t: number) => t * t * (3 - 2 * t)

/** How it stands at this moment. */
function poseOf({ spec, began, lean }: Actor, now: number): Turn {
  const [tip, turn, roll = 0] = spec.turn
  const since = now - began
  if (still.matches) return spec.turn
  if (spec.moves === 'always') return [tip, turn + (since / ROUND_TRIP) * 360, roll]
  if (spec.moves === 'sways') return [tip + 4 * wave(since / 5200), turn + 20 * wave(since / 7000), roll]
  if (spec.moves === 'once') return [tip, turn + 360 * smooth(Math.min(1, since / ONCE)), roll]
  return [tip + lean[0], turn + lean[1], roll]
}

const RADIANS = Math.PI / 180
const color = new Color()

/** What a piece is made of. Only the color of the whole thing changes when someone touches it. */
function paint(look: Look, own: string | null, now: string, bright: Texture, written: boolean) {
  const name = `${look} ${own} ${written}`
  let surface = surfaces.get(name)
  if (!surface) {
    if (surfaces.size > 60) surfaces.clear()
    surfaces.set(name, (surface = written ? takesWords(surfaceOf(look, bright)) : surfaceOf(look, bright)))
  }
  color.setStyle(own ?? now)
  surface.emissive.copy(color)
  // Pure black would hide its sides, and what glows needs little light from outside.
  if (look === 'neon') color.multiplyScalar(0.22)
  else if (Math.max(color.r, color.g, color.b) < 0.03) color.addScalar(0.022)
  surface.color.copy(color)
  return surface
}

function draw(actor: Actor, now: number) {
  const { spec, canvas, words } = actor
  const { renderer, scene, camera, solid, bright } = getStage()
  const { shape, wide, tall, deep, look, unit, wrap } = spec
  const reach = reachOf(spec)
  const away = reach * FAR
  // What is close by looks bigger, so there has to be some room around it.
  const half = reach * 1.12
  const size = Math.max(16, Math.min(MOST_PIXELS, Math.round(half * 2 * unit * spec.detail)))
  if (canvas.width !== size) {
    canvas.width = canvas.height = size
  }
  canvas.style.width = canvas.style.height = `${half * 2 * unit}px`

  const pieces = piecesOf(spec)
  const touched = getComputedStyle(canvas).color
  while (solid.children.length < pieces.length) solid.add(new Mesh())
  solid.children.forEach((child, i) => {
    const mesh = child as Mesh
    const piece = pieces[i]
    mesh.visible = piece !== undefined
    if (!piece) return
    mesh.geometry = piece.geometry
    const written = wrap !== null && words !== null && words.textContent !== '' && piece.color === null
    const surface = paint(look, piece.color, touched, bright, written)
    if (written) write(surface, shape, { wide, tall, deep }, wrap, words)
    mesh.material = surface
  })

  const [tip, turn, roll = 0] = poseOf(actor, now)
  const left = 1 - spec.pushes * actor.push
  const stretched = shape !== 'own' && !isBox(shape)
  solid.rotation.set(tip * RADIANS, turn * RADIANS, roll * RADIANS)
  solid.scale.set(stretched ? wide : 1, stretched ? tall : 1, (stretched ? deep : 1) * left)
  // Its back stays where it is.
  solid.position.set(0, 0, -deep * (1 - left)).applyEuler(solid.rotation)

  camera.fov = (Math.atan(half / away) * 2) / RADIANS
  camera.near = away - reach * 1.5
  camera.far = away + reach * 1.5
  camera.position.z = away
  camera.updateProjectionMatrix()

  // The canvas out of sight only grows, because changing its size is slow.
  const { domElement } = renderer
  if (domElement.width < size || domElement.height < size) renderer.setSize(size, size, false)
  renderer.setViewport(0, 0, size, size)
  renderer.setScissor(0, 0, size, size)
  renderer.setScissorTest(true)
  renderer.render(scene, camera)
  const to = canvas.getContext('2d')!
  to.globalCompositeOperation = 'copy'
  to.drawImage(domElement, 0, domElement.height - size, size, size, 0, 0, size, size)

  const front = frontOf(spec)
  if (words && !wrap && front !== null) {
    const lies = front - deep * 2 * (1 - left)
    words.style.transform =
      `perspective(${away * unit}px) rotateX(${-tip}deg) rotateY(${turn}deg) rotateZ(${-roll}deg) translateZ(${lies * unit}px)`
    // Words on the back of something are not there.
    words.style.visibility = Math.cos(tip * RADIANS) * Math.cos(turn * RADIANS) > 0.05 ? '' : 'hidden'
  } else if (words) {
    words.style.transform = words.style.visibility = ''
  }
}

// --- Moving ---

const pushed = ({ body, spec }: Actor) =>
  spec.pushes > 0 && !still.matches && body?.matches('[data-press], [data-shows="press"] *') ? 1 : 0

/** Takes one step, and says whether there are more to come. */
function step(actor: Actor, now: number): boolean {
  const { spec, lean, aim } = actor
  const goal = pushed(actor)
  actor.push += (goal - actor.push) * (goal ? 0.5 : 0.22)
  if (Math.abs(goal - actor.push) < 0.01) actor.push = goal
  const far = Math.hypot(aim[0] - lean[0], aim[1] - lean[1])
  if (far > 0.05) for (const i of [0, 1] as const) lean[i] += (aim[i] - lean[i]) * 0.12
  draw(actor, now)
  if (actor.push !== goal || now < actor.until || far > 0.05) return true
  if (still.matches) return false
  return spec.moves === 'always' || spec.moves === 'sways' || (spec.moves === 'once' && now - actor.began < ONCE)
}

const busy = new Set<Actor>()

function tick(now: number) {
  frame = 0
  const all = [...busy].filter((a) => a.inSight)
  for (let i = 0; i < Math.min(AT_ONCE, all.length); i++) {
    const actor = all[(first + i) % all.length]
    if (!step(actor, now)) busy.delete(actor)
  }
  first = all.length > AT_ONCE ? (first + AT_ONCE) % all.length : 0
  wake()
}

function wake(actor?: Actor) {
  if (actor) busy.add(actor)
  if (!frame && [...busy].some((a) => a.inSight)) frame = requestAnimationFrame(tick)
}

/** The ones that follow look at your finger or your mouse, wherever it is on the page. */
function look(event: PointerEvent) {
  if (still.matches) return
  for (const actor of actors) {
    if (actor.spec.moves !== 'follows' || !actor.inSight) continue
    const box = actor.canvas.getBoundingClientRect()
    const across = (event.clientX - box.left - box.width / 2) / innerWidth
    const down = (event.clientY - box.top - box.height / 2) / innerHeight
    const most = (n: number) => Math.max(-1, Math.min(1, n * 1.6))
    actor.aim = [most(down) * 30, most(across) * 42]
    wake(actor)
  }
}
addEventListener('pointermove', look, { passive: true })
addEventListener('pointerdown', look, { passive: true })

const watcher = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    for (const actor of actors) if (actor.canvas === target) actor.inSight = isIntersecting
  }
  wake()
})

const nameOf = (spec: Spec, canvas: HTMLCanvasElement, words: HTMLElement | null) =>
  JSON.stringify([{ ...spec, drawing: spec.drawing?.id }, canvas.style.color, spec.wrap && [words?.textContent, words?.style.cssText]])

/** Shows a solid on a canvas, until you call `stop`. */
export function show(canvas: HTMLCanvasElement, words: HTMLElement | null, spec: Spec) {
  const body = canvas.closest('.thing-body, .thing') // the second is in the files of a finished website
  const now = performance.now()
  let drawn = nameOf(spec, canvas, words)
  const actor: Actor = { spec, canvas, words, body, inSight: true, began: now, until: 0, push: 0, lean: [0, 0], aim: [0, 0] }
  const fetch = () => {
    if (!actor.spec.wrap || !actor.words) return
    fetchLetters(actor.words, () => {
      for (const other of actors) if (other.spec.wrap) draw(other, performance.now())
    })
  }
  draw(actor, now)
  fetch()
  actors.add(actor)
  watcher.observe(canvas)
  if (spec.moves !== 'no' && spec.moves !== 'follows') wake(actor)

  // Its color and how far it is pushed in follow from what studio.css and usePress say.
  const changes = new MutationObserver(() => {
    actor.until = performance.now() + SETTLES
    wake(actor)
  })
  const names = ['data-press', 'data-over', 'data-shows']
  if (body) changes.observe(body, { attributes: true, attributeFilter: names })
  if (body?.parentElement) changes.observe(body.parentElement, { attributes: true, attributeFilter: names })

  return {
    update(next: Spec, nextWords: HTMLElement | null) {
      // Moving it over the page changes nothing here.
      const name = nameOf(next, canvas, nextWords)
      if (name === drawn && nextWords === actor.words) return
      drawn = name
      if (next.moves !== actor.spec.moves) actor.began = performance.now()
      actor.spec = next
      actor.words = nextWords
      actor.until = performance.now() + SETTLES // a new color takes a moment
      draw(actor, performance.now())
      fetch()
      wake(actor)
    },
    stop() {
      changes.disconnect()
      watcher.unobserve(canvas)
      actors.delete(actor)
      busy.delete(actor)
    },
  }
}
