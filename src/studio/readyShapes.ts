import { createLine, type DrawnStroke } from '../draw/drawing'
import { SHAPES } from '../mosaic/shapes'
import { pointsAlong } from '../shape/flatten'
import { sizeOf, type Point } from '../shape/geometry'
import { ovalPath } from '../shape/perfectShape'
import { createThing, frameOf, placeOf, type Kind, type Look, type Thing } from './things'

/** Shapes to add where there is no Pencil to draw them. */
export const READY_SHAPES = {
  square: 'Square',
  rectangle: 'Rectangle',
  rounded: 'Rounded',
  pill: 'Pill',
  circle: 'Circle',
  flower: 'Flower',
  star: 'Star',
  leaf: 'Leaf',
  arch: 'Arch',
  quarter: 'Quarter',
  slope: 'Slope',
}
/** Drawn by hand, for the buttons in our templates. On a tile of 100 by 100, like the mosaic. */
const WOBBLY = {
  wobbly1: 'M0.4 49.6C-3.5 13.4 19.4 -2.7 48.6 0.4C80.2 2.4 101.5 16.4 99.9 51.6C98.7 89.7 73.1 101.8 43.9 99.8C16.2 98.8 3.6 82.7 0.4 49.6Z',
  wobbly2: 'M2.8 18.7C15.3 -2.4 33.6 11.7 51.1 4.7C68.7 -2.4 89.2 -4.1 97.3 18.7C103.1 39.8 98.7 76.7 92.1 90.8C79 103.1 65 89 49.7 94.3C34.3 99.6 12.3 106.6 5 87.3C-0.8 69.7 -1.6 34.5 2.8 18.7Z',
  wobbly3: 'M8.7 4.1C33.9 -7.4 66.4 9.9 90.1 0.3C99.5 8 95.9 32.9 98.8 52.1C101.7 71.2 99.5 92.3 90.9 98.1C64.2 103.8 34.7 90.4 10.2 100C-0.7 98.1 3 67.4 0.8 50.1C-1.4 32.9 0.8 8 8.7 4.1Z',
  wobbly4: 'M50 0C72.4 0 99.2 22 100 49.1C100.7 76.2 77.6 101.6 50.7 99.9C23.9 98.2 0 77.9 0 50.8C0 23.7 27.6 0 50 0Z',
}
export type PlainShape = keyof typeof READY_SHAPES
export type ReadyShape = PlainShape | keyof typeof WOBBLY
/** The ones that are also in the mosaic on the home page. */
type MosaicShape = Exclude<keyof typeof READY_SHAPES, 'square' | 'rectangle' | 'rounded' | 'pill' | 'circle'>
const MOSAIC: readonly ReadyShape[] = ['flower', 'star', 'leaf', 'arch', 'quarter', 'slope'] satisfies MosaicShape[]
const isMosaic = (shape: ReadyShape): shape is MosaicShape => MOSAIC.includes(shape)
const isWobbly = (shape: ReadyShape): shape is keyof typeof WOBBLY => shape in WOBBLY
export type ReadyUse = 'button' | 'icon'

const SIZES: Record<ReadyUse, Partial<Record<ReadyShape, [width: number, height: number]>>> = {
  button: { square: [140, 140], rectangle: [250, 88], rounded: [250, 88], pill: [250, 88], circle: [150, 150] },
  icon: { square: [220, 220], rectangle: [340, 210], rounded: [340, 210], pill: [340, 150], circle: [220, 220] },
}
const USUAL: [width: number, height: number] = [200, 200]
const LINE = 3 // how thick its edge is, in page units
const ROUND = 24 // how round the corners are; they stay like this when it is stretched
const LEAST = 24

/** Its outline, with the top left corner at 0, 0. */
export function outlineFor(shape: ReadyShape, width: number, height: number): string {
  if (shape === 'circle') {
    const [rx, ry] = [width / 2, height / 2]
    return ovalPath(rx, ry, ([x, y]) => [x + rx, y + ry])
  }
  if (isMosaic(shape) || isWobbly(shape)) {
    // Its tile is 100 by 100. Every curve is three points.
    const numbers = (isMosaic(shape) ? SHAPES[shape] : WOBBLY[shape]).match(/-?\d+(?:\.\d+)?/g)!.map((n, i) => Math.round(Number(n) * (i % 2 ? height : width)) / 100)
    const curves = Array.from({ length: (numbers.length - 2) / 6 }, (_, i) => `C${numbers.slice(2 + i * 6, 8 + i * 6).join(' ')}`)
    return `M${numbers[0]} ${numbers[1]} ${curves.join(' ')} Z`
  }
  if (shape !== 'rounded' && shape !== 'pill') return `M0 0 L${width} 0 L${width} ${height} L0 ${height} Z`
  const r = Math.min(shape === 'pill' ? Infinity : ROUND, width / 2, height / 2)
  const h = r * 0.4477 // from a corner to the handle that makes a quarter of a circle
  const [w, d] = [width, height]
  return [
    `M${r} 0 L${w - r} 0 C${w - h} 0 ${w} ${h} ${w} ${r}`,
    `L${w} ${d - r} C${w} ${d - h} ${w - h} ${d} ${w - r} ${d}`,
    `L${r} ${d} C${h} ${d} 0 ${d - h} 0 ${d - r}`,
    `L0 ${r} C0 ${h} ${h} 0 ${r} 0 Z`,
  ].join(' ')
}

/** The same kind of stroke as a perfect shape that was drawn, so everything else treats it like one. */
function strokeFor(ready: ReadyShape, width: number, height: number, color: string): DrawnStroke {
  const path = outlineFor(ready, width, height)
  const line = createLine(path, { color, size: LINE, thinning: 0 })
  const points = pointsAlong(path).map(([x, y]): Point => [x, y])
  const read = { points, closed: true, corners: [], size: sizeOf(points) }
  const name = ready === 'rounded' || ready === 'pill' || isMosaic(ready) || isWobbly(ready) ? ('rectangle' as const) : ready
  return { ...line, shape: { drawn: line.points, read, perfect: { name, path }, finish: 'perfect', smoothness: 0, ready } }
}

type Shape = {
  ready: ReadyShape
  use: Kind
  width: number
  height: number
  color: string // of its edge
  fill: string | null
  words?: string
  look?: Look
}

export const READY_WORDS = 'Button'

/** A new shape with its middle at a spot on the slide. */
export function createShape(shape: Shape, slide: string, [x, y]: Point): Thing {
  const { ready, use, width, height, color, fill, words = READY_WORDS, look = 'flat' } = shape
  const thing = createThing([strokeFor(ready, width, height, color)], 'perfect', slide)
  return { ...thing, kind: use, words, fill, look, x: x - width / 2, y: y - height / 2 }
}

export function createReady(ready: ReadyShape, use: ReadyUse, color: string, slide: string, spot: Point): Thing {
  const [width, height] = SIZES[use][ready] ?? USUAL
  return createShape({ ready, use, width, height, color, fill: color }, slide, spot)
}

/** Which ready shape this is. Once someone draws on it or rubs a part out, it is a drawing like any other. */
export function readyOf({ strokes }: Pick<Thing, 'strokes'>): ReadyShape | undefined {
  return strokes.length === 1 ? strokes[0].shape?.ready : undefined
}

/** A square stays square and a circle stays round. The others can be made as wide or tall as you like. */
export function stretches(thing: Thing) {
  const ready = readyOf(thing)
  return ready === 'rectangle' || ready === 'rounded' || ready === 'pill'
}

/** Makes it this wide and tall on the page. Its top left corner stays where it is. */
export function stretch(thing: Thing, width: number, height: number, ready = readyOf(thing)): Thing {
  if (!ready || !readyOf(thing)) return thing
  const [old] = thing.strokes
  const own = (length: number) => Math.max(LEAST, length / thing.scale - 2 * LINE)
  const stroke = { ...strokeFor(ready, own(width), own(height), old.color), id: old.id }
  const next = { ...thing, strokes: [stroke] }
  // The strokes may have been moved within the thing.
  const [from, to] = [frameOf(thing.strokes), frameOf(next.strokes)]
  return { ...next, x: thing.x + (from.left - to.left) * thing.scale, y: thing.y + (from.top - to.top) * thing.scale }
}

/** Turns it into another shape of the same size, in the same place. */
export function reshape(thing: Thing, ready: ReadyShape): Thing {
  const { width, height } = placeOf(thing)
  return stretch(thing, width, height, ready)
}

/** Gives it another color. Its edge goes along, or it would show around the new one. */
export function recolor(thing: Thing, fill: string): Thing {
  if (!readyOf(thing)) return { ...thing, fill }
  return { ...thing, fill, strokes: thing.strokes.map((s) => ({ ...s, color: fill })) }
}

/** How big it is now, for the corner you pull. */
export function stretchFrom(thing: Thing, dx: number, dy: number): Thing {
  const { width, height } = placeOf(thing)
  return stretch(thing, width + dx, height + dy)
}
