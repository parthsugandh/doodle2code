import {
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type Texture,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { isKey, type SolidShape, type Turn } from './solids'
import type { Look } from './things'

/**
 * Draws the solids. This file and Three.js are only loaded once there is a solid to draw.
 * A browser allows few 3D canvases at once, so there is one, out of sight. Each solid is drawn on
 * it in turn, and copied to its own plain canvas on the page.
 */

/** Sizes are in halves of its height: a solid that is not wide reaches from -1 to 1. */
export type Spec = {
  shape: SolidShape
  wide: number // its width / its height
  look: Look
  turn: Turn
  moves: 'no' | 'once' | 'always' | 'sways' | 'follows'
  unit: number // half its height, in CSS pixels
  detail: number // how many times more pixels than that
  pushes: boolean
}

type Actor = {
  spec: Spec
  canvas: HTMLCanvasElement
  words: HTMLElement | null
  body: Element | null // what gets pressed
  inSight: boolean
  began: number
  until: number // keeps drawing until then, while its color changes
  push: number // 0 to 1
  lean: Turn
  aim: Turn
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
      const [x, y, z] = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]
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
const SIDES = [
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

const KEY_DEEP = 0.36 // half of how thick a bar is

function build(shape: SolidShape, wide: number): BufferGeometry {
  if (shape === 'ball') return new SphereGeometry(0.98, 72, 48)
  if (shape === 'ring') return new TorusGeometry(0.7, 0.29, 40, 96)
  if (isKey(shape)) {
    const soft = 0.12
    const round = shape === 'pill' ? 1 - soft : 0.42
    return softened(
      (n, to) => {
        const flat = Math.hypot(n.x, n.y) || 1
        to.set(
          sign(n.x) * (wide - soft - round) + (n.x / flat) * round,
          sign(n.y) * (1 - soft - round) + (n.y / flat) * round,
          sign(n.z) * (KEY_DEEP - soft),
        )
      },
      soft,
      SIDES,
      false,
    )
  }
  if (shape === 'cube') {
    const [soft, half] = [0.1, 0.72]
    const to = half - soft
    return softened((n, p) => p.set(sign(n.x) * to, sign(n.y) * to, sign(n.z) * to), soft, SIDES, false)
  }
  if (shape === 'pyramid') {
    const [soft, half, up, down] = [0.07, 0.8, 0.86, -0.66]
    const base = [-1, 1].flatMap((x) => [-1, 1].map((z) => new Vector3(x * half, down, z * half)))
    const slope = new Vector3(0, half, up - down).normalize()
    const slopes = [0, 1, 2, 3].map((i) => slope.clone().applyAxisAngle(new Vector3(0, 1, 0), (i * Math.PI) / 2))
    return softened(cornersOf([new Vector3(0, up, 0), ...base]), soft, [...slopes, SIDES[3]], true)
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
    [SIDES[2], SIDES[3]],
    true,
  )
}

/** The flat front that words lie on, or null when they just float in front. */
const frontOf = (shape: SolidShape) => (isKey(shape) ? KEY_DEEP : shape === 'cube' ? 0.72 : null)
/** The furthest it reaches from its middle, however it is turned. */
const reachOf = (shape: SolidShape, wide: number) =>
  isKey(shape) ? Math.hypot(wide, 1, KEY_DEEP) - 0.1 : shape === 'cube' || shape === 'pyramid' ? 1.32 : 1.14

const FAR = 5 // how far away you stand, in times its own size

const shapes = new Map<string, BufferGeometry>()
function shapeOf({ shape, wide }: Spec) {
  const name = isKey(shape) ? `${shape} ${wide.toFixed(2)}` : shape
  let geometry = shapes.get(name)
  if (!geometry) {
    // While you stretch a bar there is a new one every time.
    if (shapes.size > 40) {
      for (const old of shapes.values()) old.dispose()
      shapes.clear()
    }
    geometry = build(shape, wide)
    shapes.set(name, geometry)
  }
  return geometry
}

function surfaceOf(look: Look, bright: Texture) {
  const material = new MeshPhysicalMaterial({ emissiveIntensity: 0, side: look === 'glass' ? DoubleSide : undefined })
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

type Stage = { renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera; mesh: Mesh; bright: Texture }
let stage: Stage | null = null
const surfaces = new Map<Look, MeshPhysicalMaterial>()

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
  surfaces.clear() // they belonged to the canvas before this one
  scene.environmentIntensity = 0.4
  rooms.dispose()
  const sun = new DirectionalLight('#fff', 2.2) // from the top left, like the other looks
  sun.position.set(-3, 5, 5)
  const mesh = new Mesh()
  scene.add(sun, mesh)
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
  stage = { renderer, scene, camera: new PerspectiveCamera(), mesh, bright }
  return stage
}

const wave = (t: number) => Math.sin(t * Math.PI * 2)
const smooth = (t: number) => t * t * (3 - 2 * t)

/** How it stands at this moment. */
function poseOf({ spec, began, lean }: Actor, now: number): Turn {
  const [tip, turn] = spec.turn
  const since = now - began
  if (still.matches) return spec.turn
  if (spec.moves === 'always') return [tip, turn + (since / ROUND_TRIP) * 360]
  if (spec.moves === 'sways') return [tip + 4 * wave(since / 5200), turn + 20 * wave(since / 7000)]
  if (spec.moves === 'once') return [tip, turn + 360 * smooth(Math.min(1, since / ONCE))]
  return [tip + lean[0], turn + lean[1]]
}

const RADIANS = Math.PI / 180
const color = new Color()

function draw(actor: Actor, now: number) {
  const { spec, canvas, words } = actor
  const { renderer, scene, camera, mesh, bright } = getStage()
  const { shape, wide, look, unit } = spec
  const reach = reachOf(shape, wide)
  const away = reach * FAR
  // What is close by looks bigger, so there has to be some room around it.
  const half = reach * 1.12
  const size = Math.max(16, Math.min(MOST_PIXELS, Math.round(half * 2 * unit * spec.detail)))
  if (canvas.width !== size) {
    canvas.width = canvas.height = size
  }
  canvas.style.width = canvas.style.height = `${half * 2 * unit}px`

  const [tip, turn] = poseOf(actor, now)
  const deep = 1 - 0.62 * actor.push
  mesh.geometry = shapeOf(spec)
  mesh.rotation.set(tip * RADIANS, turn * RADIANS, 0)
  mesh.scale.set(1, 1, deep)
  // Its back stays where it is.
  mesh.position.set(0, 0, -KEY_DEEP * (1 - deep)).applyEuler(mesh.rotation)

  let surface = surfaces.get(look)
  if (!surface) surfaces.set(look, (surface = surfaceOf(look, bright)))
  color.setStyle(getComputedStyle(canvas).color)
  surface.emissive.copy(color)
  // Pure black would hide its sides, and what glows needs little light from outside.
  if (look === 'neon') color.multiplyScalar(0.22)
  else if (Math.max(color.r, color.g, color.b) < 0.03) color.addScalar(0.022)
  surface.color.copy(color)
  mesh.material = surface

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

  const front = frontOf(shape)
  if (words && front !== null) {
    const lies = front - KEY_DEEP * 2 * (1 - deep)
    words.style.transform =
      `perspective(${away * unit}px) rotateX(${-tip}deg) rotateY(${turn}deg) translateZ(${lies * unit}px)`
    // Words on the back of something are not there.
    words.style.visibility = Math.cos(tip * RADIANS) * Math.cos(turn * RADIANS) > 0.05 ? '' : 'hidden'
  }
}

// --- Moving ---

const pushed = ({ body, spec }: Actor) =>
  spec.pushes && !still.matches && body?.matches('[data-press], [data-shows="press"] *') ? 1 : 0

/** Takes one step, and says whether there are more to come. */
function step(actor: Actor, now: number): boolean {
  const { spec, lean, aim } = actor
  const goal = pushed(actor)
  actor.push += (goal - actor.push) * (goal ? 0.5 : 0.22)
  if (Math.abs(goal - actor.push) < 0.01) actor.push = goal
  const far = Math.hypot(aim[0] - lean[0], aim[1] - lean[1])
  if (far > 0.05) for (const i of [0, 1]) lean[i] += (aim[i] - lean[i]) * 0.12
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

const nameOf = (spec: Spec, canvas: HTMLCanvasElement) => JSON.stringify(spec) + canvas.style.color

/** Shows a solid on a canvas, until you call `stop`. */
export function show(canvas: HTMLCanvasElement, words: HTMLElement | null, spec: Spec) {
  const body = canvas.closest('.thing-body')
  const now = performance.now()
  let drawn = nameOf(spec, canvas)
  const actor: Actor = { spec, canvas, words, body, inSight: true, began: now, until: 0, push: 0, lean: [0, 0], aim: [0, 0] }
  draw(actor, now)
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
      const name = nameOf(next, canvas)
      if (name === drawn && nextWords === actor.words) return
      drawn = name
      if (next.moves !== actor.spec.moves) actor.began = performance.now()
      actor.spec = next
      actor.words = nextWords
      actor.until = performance.now() + SETTLES // a new color takes a moment
      draw(actor, performance.now())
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
