import { boundsOf, type Point } from '../shape/geometry'
import { createShape, READY_WORDS, readyOf, type ReadyShape } from './readyShapes'
import { drawingOf } from './solidDrawing'
import { bodyOf, kindOf, NEW_WORDS, type Look, type Thing } from './things'
import type { Topping } from './toppings'
import { rolled, type Turn } from './turning'
import type { Way, Wrap } from './wrapping'

/** Shapes with real sides, that you can turn. The first two are made to be pressed. */
export const SOLIDS = {
  bar: 'Bar',
  pill: 'Pill',
  cube: 'Cube',
  ball: 'Ball',
  ring: 'Ring',
  cylinder: 'Cylinder',
  cone: 'Cone',
  pyramid: 'Pyramid',
}
export type ReadySolid = keyof typeof SOLIDS
/** Or what you drew yourself, with thickness. */
export type SolidShape = ReadySolid | 'own'

export type Solid = {
  shape: SolidShape
  turn: Turn
  deep?: number // half of how thick it is, when you chose that
  wasPuffy?: boolean // it looked like that before it was in 3D, so it does again when it is flat
  wrap?: Wrap // its words bend with it, instead of lying flat on the front
  topping?: Topping // icing and sprinkles
}

type Start = { flat: ReadyShape; size: [width: number, height: number] }

// Under every solid lies a flat shape. It holds the size and the color, and shows where 3D cannot.
const STARTS: Record<ReadySolid, Start> = {
  bar: { flat: 'rounded', size: [270, 96] },
  pill: { flat: 'pill', size: [270, 96] },
  cube: { flat: 'square', size: [220, 220] },
  ball: { flat: 'circle', size: [220, 220] },
  ring: { flat: 'circle', size: [220, 220] },
  cylinder: { flat: 'square', size: [220, 220] },
  cone: { flat: 'circle', size: [220, 220] },
  pyramid: { flat: 'square', size: [220, 220] },
}

/** How each shows best that it has sides. */
const TURNS: Record<SolidShape, Turn> = {
  bar: [-24, -14, 0],
  pill: [-24, -14, 0],
  cube: [24, -34, 0],
  ball: [0, 0, 0],
  ring: [28, -36, 0],
  cylinder: [24, 0, 0],
  cone: [16, 0, 0],
  pyramid: [18, -32, 0],
  own: [-14, -28, 0],
}

/** What the looks are called when they are what a solid is made of. */
export const SURFACES: Record<Look, string> = {
  puffy: 'Shiny',
  flat: 'Matte',
  soft: 'Soft',
  glass: 'Glass',
  metal: 'Metal',
  neon: 'Glow',
}

/** You push these in, like a key. */
export const isKey = (shape: SolidShape) => shape === 'bar' || shape === 'pill'

export function createSolid(shape: ReadySolid, color: string, slide: string, spot: Point): Thing {
  const { flat, size } = STARTS[shape]
  const [width, height] = size
  const use = isKey(shape) ? 'button' : 'icon'
  const thing = createShape({ ready: flat, use, width, height, color, fill: color, look: 'puffy' }, slide, spot)
  return { ...thing, solid: { shape, turn: TURNS[shape] } }
}

/** Half of how thick it is: 1 is as thick as it is high. */
export function deepOf({ solid, strokes }: Pick<Thing, 'solid' | 'strokes'>): number {
  const { shape, deep } = solid!
  if (deep !== undefined) return deep
  if (shape === 'own') return drawingOf(strokes).deep
  return isKey(shape) ? 0.36 : shape === 'cube' ? 0.72 : 1
}

/** The solid that a flat shape stands for: a circle is a ball seen from any side, a square is a cube. */
export function solidFor(thing: Thing): SolidShape {
  const ready = readyOf(thing)
  const isButton = kindOf(thing) === 'button'
  if (ready === 'pill') return 'pill'
  if (ready === 'rounded') return isButton ? 'bar' : 'cube'
  if (isRing(thing)) return 'ring'
  const [stroke] = thing.strokes
  if (thing.strokes.length !== 1 || !stroke.shape?.read.closed || !stroke.shape.perfect) return 'own'
  const { name, path } = stroke.shape.perfect
  if (name === 'circle' || name === 'oval') return 'ball'
  if (name === 'square') return 'cube'
  if (name === 'rectangle') return isButton ? 'bar' : 'cube'
  if (name === 'triangle' && pointsUp(path)) return 'pyramid'
  return 'own'
}

/** One circle in the middle of another, like a donut. */
function isRing({ strokes }: Thing) {
  if (strokes.length !== 2 || !strokes.every((s) => ['circle', 'oval'].includes(s.shape?.perfect?.name ?? ''))) return false
  const [inside, outside] = strokes.map((s) => boundsOf(s.points)).sort((a, b) => a.right - a.left - (b.right - b.left))
  const wide = outside.right - outside.left
  const share = (inside.right - inside.left) / wide
  const off = Math.hypot(inside.left + inside.right - outside.left - outside.right, inside.top + inside.bottom - outside.top - outside.bottom) / 2
  return share > 0.15 && share < 0.8 && off < wide * 0.15
}

function pointsUp(path: string) {
  const n = (path.match(/-?[\d.]+/g) ?? []).map(Number)
  const tips = [0, 2, 4].map((i): Point => [n[i], n[i + 1]])
  const { top, bottom } = boundsOf(tips)
  return tips.filter(([, y]) => y > top + (bottom - top) * 0.75).length === 2
}

/** Gives a thing sides, or other ones. It stays where it is, and keeps its colors, words and link. */
export function solidify(thing: Thing, shape: SolidShape): Thing {
  const { solid } = thing
  const wasPuffy = solid ? solid.wasPuffy : thing.look === 'puffy'
  const unturned = !solid || String(solid.turn) === String(TURNS[solid.shape])
  return {
    ...thing,
    look: !solid && thing.look === 'flat' ? 'puffy' : thing.look,
    solid: {
      shape,
      turn: unturned ? TURNS[shape] : solid.turn,
      ...(wasPuffy && { wasPuffy }),
      ...(solid?.wrap && { wrap: solid.wrap }),
      ...(solid?.topping && { topping: solid.topping }),
    },
  }
}

/** Takes the sides away again. A thing that was flat before looks as it did then. */
export function flatten(thing: Thing): Thing {
  const { solid, look } = thing
  return { ...thing, solid: undefined, look: solid && !solid.wasPuffy && look === 'puffy' ? 'flat' : look }
}

export function withSolid(thing: Thing, part: Partial<Solid>): Thing {
  return thing.solid ? { ...thing, solid: { ...thing.solid, ...part } } : thing
}

/** A line on its own has no surface to write on. */
export const canWrap = ({ solid, strokes }: Thing) => solid !== undefined && (solid.shape !== 'own' || bodyOf(strokes) !== null)

/** Icing and small things on it. Without either there is nothing to keep. */
export function withTopping(thing: Thing, part: Partial<Topping>): Thing {
  const next = { ...thing.solid?.topping, ...part }
  return withSolid(thing, { topping: next.bit || next.icing ? next : undefined })
}

const FIRST_WORDS = 'Your words'
const START_WORDS = [NEW_WORDS, READY_WORDS]

/** Puts its words around it another way, or takes them off its surface. */
export function wrapWords(thing: Thing, way: Way | null): Thing {
  const { solid, words } = thing
  if (!solid) return thing
  if (!way) return withSolid(thing, { wrap: undefined })
  // What a button starts with says nothing on something you do not press.
  const usual = START_WORDS.includes(words) && kindOf(thing) !== 'button'
  return { ...withSolid(thing, { wrap: { ...solid.wrap, way } }), words: usual ? FIRST_WORDS : words }
}

export function withWrap(thing: Thing, part: Partial<Wrap>): Thing {
  const { solid } = thing
  return solid?.wrap ? withSolid(thing, { wrap: { ...solid.wrap, ...part } }) : thing
}

/** Rolls it under your finger by this many degrees. */
export function turnBy(thing: Thing, right: number, down: number): Thing {
  return thing.solid ? withSolid(thing, { turn: rolled(thing.solid.turn, right, down) }) : thing
}

/** Looked at straight, from every side. */
export const SIDES: Record<string, Turn> = {
  Front: [0, 0, 0],
  Left: [0, 90, 0],
  Top: [90, 0, 0],
  Back: [0, 180, 0],
  Right: [0, -90, 0],
  Bottom: [-90, 0, 0],
}

/** Turning and following are real when something has sides. */
export const turnsItself = ({ solid, motion }: Thing) => solid !== undefined && (motion === 'turn' || motion === 'tilt')
