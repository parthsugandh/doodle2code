import type { Point } from '../shape/geometry'
import { createShape, type ReadyShape } from './readyShapes'
import type { Look, Thing } from './things'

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
export type SolidShape = keyof typeof SOLIDS

/** How far it is turned, in degrees: its top towards you, and its front to the right. */
export type Turn = [tip: number, turn: number]
export type Solid = { shape: SolidShape; turn: Turn }

type Start = { flat: ReadyShape; size: [width: number, height: number]; turn: Turn }

// Under every solid lies a flat shape. It holds the size and the color, and shows where 3D cannot.
const STARTS: Record<SolidShape, Start> = {
  bar: { flat: 'rounded', size: [270, 96], turn: [-24, -14] },
  pill: { flat: 'pill', size: [270, 96], turn: [-24, -14] },
  cube: { flat: 'square', size: [220, 220], turn: [24, -34] },
  ball: { flat: 'circle', size: [220, 220], turn: [0, 0] },
  ring: { flat: 'circle', size: [220, 220], turn: [28, -36] },
  cylinder: { flat: 'square', size: [220, 220], turn: [24, 0] },
  cone: { flat: 'circle', size: [220, 220], turn: [16, 0] },
  pyramid: { flat: 'square', size: [220, 220], turn: [18, -32] },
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

export function createSolid(shape: SolidShape, color: string, slide: string, spot: Point): Thing {
  const { flat, size, turn } = STARTS[shape]
  const [width, height] = size
  const use = isKey(shape) ? 'button' : 'icon'
  const thing = createShape({ ready: flat, use, width, height, color, fill: color, look: 'puffy' }, slide, spot)
  return { ...thing, solid: { shape, turn } }
}

const MOST_TIP = 85 // any further and it would be upside down

/** Turns it by this many degrees. */
export function turnBy(thing: Thing, tip: number, turn: number): Thing {
  if (!thing.solid) return thing
  const [oldTip, oldTurn] = thing.solid.turn
  const around = ((((oldTurn + turn + 180) % 360) + 360) % 360) - 180
  return {
    ...thing,
    solid: { ...thing.solid, turn: [Math.max(-MOST_TIP, Math.min(MOST_TIP, oldTip + tip)), around] },
  }
}

/** Turning and following are real when something has sides. */
export const turnsItself = ({ solid, motion }: Thing) => solid !== undefined && (motion === 'turn' || motion === 'tilt')
