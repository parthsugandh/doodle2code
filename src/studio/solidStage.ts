import {
  type BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  FrontSide,
  Group,
  type InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  type Texture,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Drawing } from './solidDrawing'
import type { SolidShape } from './solids'
import { build, buildBox, buildDrawing, CUBE, isBox, type Piece } from './solidShapes'
import type { Look } from './things'
import { isFrontal, type Topping } from './toppings'
import { iced, ICING, scatter, spotsOn, type Free } from './toppingShapes'
import type { Turn } from './turning'
import type { Wrap } from './wrapping'
import { fetchLetters, forgetLetters, takesWords, wordsAt, write } from './wrapShader'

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
  topping?: Topping // icing and sprinkles
  bit?: Drawing | null // your own drawing, when that is what lies on it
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

/** The flat front that words lie on, or null when they just float in front. */
const frontOf = (spec: Spec) => (spec.shape === 'own' || isBox(spec.shape) ? spec.deep + layerOf(spec) : null)

/** How far the icing lifts what lies on its front. */
const layerOf = ({ shape, topping }: Spec) => (topping?.icing && isFrontal(shape) ? ICING : 0)

/** The furthest it reaches from its middle, however it is turned. */
const reachOf = (spec: Spec) => bareReachOf(spec) + (spec.topping ? 0.06 + 0.05 * (spec.topping.size ?? 1) : 0)

function bareReachOf({ shape, wide, tall, deep }: Spec) {
  if (shape === 'cube') return Math.hypot(wide * CUBE, tall * CUBE, deep) * 1.02
  if (shape === 'own' || isBox(shape)) return Math.hypot(wide, tall, deep)
  if (shape === 'ball' || shape === 'ring') return Math.max(wide, tall, deep) * 1.02
  if (shape === 'pyramid') return Math.hypot(wide * 0.8, tall * 0.8, deep * 0.8)
  return Math.hypot(Math.max(wide, deep) * 0.8, tall * 0.9)
}

const FAR = 5 // how far away you stand, in times its own size

/** Solids that are not boxes are all built in one size, and stretched. */
const isStretched = (shape: SolidShape) => shape !== 'own' && !isBox(shape)
const stretchOf = ({ shape, wide, tall, deep }: Spec) => (isStretched(shape) ? new Vector3(wide, tall, deep) : new Vector3(1, 1, 1))

const shapes = new Map<string, Piece[]>()
const sizeName = ({ wide, tall, deep }: Spec) => [wide, tall, deep].map((n) => n.toFixed(2)).join(' ')

function nameOfShape(spec: Spec) {
  const { shape, deep, drawing, color } = spec
  return drawing ? `${drawing.id} ${deep.toFixed(2)} ${color}` : isBox(shape) ? `${shape} ${sizeName(spec)}` : shape
}

function piecesOf(spec: Spec): Piece[] {
  const { shape, wide, tall, deep, drawing, color } = spec
  const name = nameOfShape(spec)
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

// --- What lies on them ---

/** Keeps the last ones, and throws the others away. */
function kept<T>(all: Map<string, T>, most: number, name: string, make: () => T, drop: (old: T) => void): T {
  let one = all.get(name)
  if (one === undefined) {
    if (all.size >= most) {
      for (const old of all.values()) drop(old)
      all.clear()
    }
    all.set(name, (one = make()))
  }
  return one
}

const layers = new Map<string, BufferGeometry>()
const places = new Map<string, ReturnType<typeof spotsOn>>()
const strewn = new Map<string, InstancedMesh[]>()

const icingOf = (spec: Spec) =>
  kept(
    layers,
    24,
    `${nameOfShape(spec)} ${sizeName(spec)}`,
    () => iced(isStretched(spec.shape) ? build(spec.shape, 2) : piecesOf(spec)[0].geometry, spec.shape, spec, stretchOf(spec)),
    (old) => old.dispose(),
  )

/** Where its words are, so that nothing lies on top of them. */
function wordsOn({ shape, wide, tall, deep, wrap, unit }: Spec, words: HTMLElement | null): Free | null {
  if (!words?.textContent) return null
  if (wrap) return wordsAt(shape, { wide, tall, deep }, wrap, words)
  if (isStretched(shape)) return null
  const [w, h] = [words.offsetWidth / 2 / unit, words.offsetHeight / 2 / unit]
  return {
    name: `${w.toFixed(2)} ${h.toFixed(2)}`,
    taken: (at, _, room) => at.z > deep * 0.5 && Math.abs(at.x) < w + room + 0.04 && Math.abs(at.y) < h + room * 0.6,
  }
}

function toppingOf(spec: Spec, words: HTMLElement | null): InstancedMesh[] {
  const { shape, topping, bit = null, drawing, deep } = spec
  if (!topping?.bit) return []
  const free = wordsOn(spec, words)
  const where = `${nameOfShape(spec)} ${sizeName(spec)} ${topping.side}`
  const name = `${where} ${JSON.stringify(topping)} ${bit?.id} ${free?.name}`
  return kept(
    strewn,
    60,
    name,
    () => {
      const spots = kept(places, 30, where, () => spotsOn(piecesOf(spec)[0].geometry, shape, spec, stretchOf(spec), topping.side === 'top'), () => {})
      return scatter(spots, topping, bit, drawing, deep, free)
    },
    (old) => old.forEach((mesh) => mesh.dispose()),
  )
}

/** Sprinkles shine like the solid they lie on, but never let light through. */
const lookOn = (look: Look): Look => (look === 'glass' || look === 'flat' ? 'puffy' : look)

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

type Stage = { renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera; solid: Group; strewn: Group; bright: Texture }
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
  const [solid, strewn] = [new Group(), new Group()]
  scene.add(sun, solid, strewn)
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
  stage = { renderer, scene, camera: new PerspectiveCamera(), solid, strewn, bright }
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
  color.setStyle(own === null || own === 'icing' ? now : own)
  surface.emissive.copy(color)
  // Pure black would hide its sides, and what glows needs little light from outside.
  if (look === 'neon') color.multiplyScalar(0.22)
  else if (Math.max(color.r, color.g, color.b) < 0.03) color.addScalar(0.022)
  surface.color.copy(color)
  return surface
}

/** What sprinkles are made of. Each brings its own color, also for what glows. */
function strewnSurface(look: Look, bright: Texture) {
  const name = `strewn ${look}`
  let surface = surfaces.get(name)
  if (!surface) {
    surfaces.set(name, (surface = surfaceOf(look, bright)))
    surface.emissive.set('#fff')
    if (look === 'neon') surface.color.multiplyScalar(0.22)
    surface.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;',
      )
    }
    surface.customProgramCacheKey = () => 'strewn'
  }
  return surface
}

function draw(actor: Actor, now: number) {
  const { spec, canvas, words } = actor
  const { renderer, scene, camera, solid, strewn, bright } = getStage()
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

  const { icing } = spec.topping ?? {}
  const own = piecesOf(spec)
  const pieces: Piece[] = icing ? [...own, { geometry: icingOf(spec), color: icing }] : own
  const touched = getComputedStyle(canvas).color
  while (solid.children.length < pieces.length) solid.add(new Mesh())
  solid.children.forEach((child, i) => {
    const mesh = child as Mesh
    const piece = pieces[i]
    mesh.visible = piece !== undefined
    if (!piece) return
    mesh.geometry = piece.geometry
    const isIcing = icing !== undefined && i === own.length
    const written = wrap !== null && words !== null && words.textContent !== '' && (piece.color === null || isIcing)
    const surface = paint(isIcing ? lookOn(look) : look, isIcing ? 'icing' : piece.color, isIcing ? icing : touched, bright, written)
    // Eyes and a mouth lie on the icing, not under it.
    mesh.position.z = !isIcing && piece.color !== null ? layerOf(spec) : 0
    if (written) write(surface, shape, { wide, tall, deep }, wrap, words)
    mesh.material = surface
  })

  const [tip, turn, roll = 0] = poseOf(actor, now)
  const left = 1 - spec.pushes * actor.push
  solid.rotation.set(tip * RADIANS, turn * RADIANS, roll * RADIANS)
  solid.scale.copy(stretchOf(spec))
  solid.scale.z *= left
  // Its back stays where it is.
  solid.position.set(0, 0, -deep * (1 - left)).applyEuler(solid.rotation)

  strewn.clear()
  const small = toppingOf(spec, words)
  if (small.length > 0) {
    const surface = strewnSurface(lookOn(look), bright)
    for (const mesh of small) strewn.add(Object.assign(mesh, { material: surface }))
    strewn.rotation.copy(solid.rotation)
    strewn.position.copy(solid.position)
    strewn.scale.set(1, 1, left)
  }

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
  JSON.stringify([{ ...spec, drawing: spec.drawing?.id, bit: spec.bit?.id }, canvas.style.color, spec.wrap && [words?.textContent, words?.style.cssText]])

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
