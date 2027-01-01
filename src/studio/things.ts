import type { Arrival } from '../motion/arrivals'
import type { Route } from '../motion/routes'
import { readableOn } from '../draw/color'
import { createStroke, strokeIdsAfter, type DrawnStroke, type StrokeStyle } from '../draw/drawing'
import { erase } from '../draw/erase'
import { addShape, outlineOf, type Finish } from '../draw/shapes'
import type { WordStyle } from './fonts'
import type { InkPoint } from '../ink/stroke'
import { areaOf, boundsOf, type Point } from '../shape/geometry'
import type { Solid } from './solids'
import type { Touch } from './touch'
import { joinStrokes } from '../shape/joinStrokes'

export const KINDS = { button: 'Button', icon: 'Icon', box: 'Box' }
export type Kind = keyof typeof KINDS

export const MOTIONS = {
  none: 'Still',
  wobble: 'Wobble',
  bounce: 'Bounce',
  float: 'Float',
  draw: 'Draws itself',
  turn: 'Turn',
  tilt: 'Follow',
}
export type Motion = keyof typeof MOTIONS

/** What a thing seems to be made of. */
export const LOOKS = { flat: 'Flat', glass: 'Glass', soft: 'Soft', puffy: 'Puffy', metal: 'Metal', neon: 'Neon' }
export type Look = keyof typeof LOOKS

/** Things you add instead of draw: a picture of your own, or words. Sizes are in page units. */
export type Content = { width: number; height: number } & (
  | { type: 'picture'; file: string; about: string; behind: boolean }
  | ({ type: 'text'; text: string; color: string } & WordStyle)
)

/**
 * Something you drew, living on the page. Its strokes keep the numbers they were drawn
 * with; x, y and scale say how far it has been moved and resized since.
 */
export type Thing = {
  id: number
  strokes: DrawnStroke[]
  content?: Content // when it was added instead of drawn; then it has no strokes
  kind: Kind | null // null until you choose; then we go by its shape
  finish: Finish
  words: string
  fill: string | null
  look: Look
  motion: Motion
  arrives?: Arrival // how it comes into view on the finished website; without it, what suits it
  route?: Route // the path it keeps moving along on the finished website
  touch?: Touch // what it does when someone touches it
  solid?: Solid // in 3D; its strokes are then the flat shape under it
  slide: string // the slide it is on
  goesTo: string | null // the slide a tap takes you to
  twin: number // copies of the same drawing on other slides share this number
  x: number
  y: number
  scale: number
  turn?: number // in degrees, around its middle
}

export const turnOf = ({ turn }: Thing) => (turn ? `${turn}deg` : undefined)

export const NEW_WORDS = 'Shop now'
const SMALLEST = 24 // page units; still possible to grab
const NEARBY = 28 // a stroke this close to the chosen thing belongs to it

let lastId = 0

/** After opening saved work: new things must not get a number that is already taken. */
export function idsAfter(things: Thing[]) {
  lastId = Math.max(lastId, ...things.map((t) => t.id))
  for (const { strokes } of things) for (const { id } of strokes) strokeIdsAfter(id)
}

export function createThing(strokes: DrawnStroke[], finish: Finish, slide = 'slide-1'): Thing {
  lastId += 1
  return {
    id: lastId,
    strokes,
    kind: null,
    finish,
    words: NEW_WORDS,
    fill: null,
    look: 'flat',
    motion: 'none',
    slide,
    goesTo: null,
    twin: lastId,
    x: 0,
    y: 0,
    scale: 1,
  }
}

/** A picture or words, with its middle at a spot on the slide. */
export function createContent(content: Content, slide: string, [x, y]: Point): Thing {
  const thing = createThing([], 'smooth', slide)
  return { ...thing, content, x: x - content.width / 2, y: y - content.height / 2 }
}

/** What is left of a thing once you reshaped it: its new look as a picture, in a new place. Its link and motion stay. */
export function asPicture(thing: Thing, file: string, about: string, box: Box): Thing {
  const { solid: _, ...rest } = thing
  const { left: x, top: y, width, height } = box
  const content: Content = { type: 'picture', file, about, behind: kindOf(thing) === 'box', width, height }
  const motion = thing.motion === 'draw' || thing.solid ? 'none' : thing.motion
  return { ...rest, strokes: [], content, kind: null, look: 'flat', motion, x, y, scale: 1 }
}

/** The same drawing on another slide. */
export function copyThing(thing: Thing, slide: string): Thing {
  lastId += 1
  return { ...thing, id: lastId, slide }
}

type Box = { left: number; top: number; width: number; height: number }

/** The smallest box with all of them in it. */
export function boxAround(things: Thing[]): Box {
  const { left, top, right, bottom } = boundsOf(
    things.map(placeOf).flatMap((p): Point[] => [[p.left, p.top], [p.left + p.width, p.top + p.height]]),
  )
  return { left, top, width: right - left, height: bottom - top }
}

/** Where a thing is on the page now. */
export function placeOf(thing: Thing): Box {
  const { x, y, scale } = thing
  const { left, top, width, height } = ownFrame(thing)
  return { left: x + left * scale, top: y + top * scale, width: width * scale, height: height * scale }
}

/** Its size before moving and resizing. */
function ownFrame({ strokes, content }: Thing): Box {
  return content ? { left: 0, top: 0, width: content.width, height: content.height } : frameOf(strokes)
}

function touches(a: Box, b: Box, gap = 0) {
  return (
    a.left < b.left + b.width + gap &&
    b.left < a.left + a.width + gap &&
    a.top < b.top + b.height + gap &&
    b.top < a.top + a.height + gap
  )
}

/** The topmost thing under a spot on the page. */
export function thingAt(things: Thing[], [left, top]: Point) {
  return things.findLast((t) => touches(placeOf(t), { left, top, width: 0, height: 0 }))
}

/**
 * Adds a stroke to a slide, given the things on it. Drawn on or near the chosen thing, or
 * on top of another, it becomes part of that; anywhere else it starts a new one. Boxes are the exception: they
 * are there to hold other things, so drawing inside one starts something new. So are pictures.
 */
export function addStroke(
  things: Thing[],
  chosenId: number | null,
  points: InkPoint[],
  style: StrokeStyle,
  finish: Finish,
  slide?: string,
): { things: Thing[]; id: number } {
  const { left, top, right, bottom } = boundsOf(points)
  const drawn = { left, top, width: right - left, height: bottom - top }
  const near = (t: Thing) =>
    !t.content && !t.solid && t.kind !== 'box' && touches(placeOf(t), drawn, t.id === chosenId ? NEARBY : 0)
  // The last side of a shape may join up two sides that are far apart, so far seen as two things.
  const meets = things.filter((t) => near(t) || continues(t, points, style))

  const target = meets.find((t) => t.id === chosenId) ?? meets.at(-1)
  if (!target) {
    const thing = createThing(draw([], points, style, finish), finish, slide)
    return { things: [...things, thing], id: thing.id }
  }

  const others = meets.filter((t) => t !== target && continues(t, points, style) && !isMoved(target))
  const { x, y, scale } = target
  const own = points.map(([px, py, force]): InkPoint => [(px - x) / scale, (py - y) / scale, force])
  const strokes = draw(
    [...others.flatMap((t) => t.strokes), ...target.strokes],
    own,
    { ...style, size: style.size / scale },
    target.finish,
  )
  return {
    things: things
      .filter((t) => !others.includes(t))
      .map((t) => (t === target ? { ...t, strokes } : t)),
    id: target.id,
  }
}

function draw(strokes: DrawnStroke[], points: InkPoint[], style: StrokeStyle, finish: Finish) {
  return (
    addShape(strokes, points, style, finish)?.strokes ??
    // Too small to be a shape: a dot, such as an eye.
    [...strokes, createStroke(points.slice(0, 1), { ...style, size: style.size * 1.5 })]
  )
}

const isMoved = ({ x, y, scale }: Thing) => x !== 0 || y !== 0 || scale !== 1

function continues(thing: Thing, points: InkPoint[], { color, size }: StrokeStyle) {
  if (isMoved(thing) || thing.solid || thing.kind === 'box') return false
  return thing.strokes.some(
    ({ shape, ...s }) =>
      shape && !shape.read.closed && s.color === color && s.size === size && joinStrokes(shape.drawn, points),
  )
}

/** Rubs out ink wherever it is on the page. Things with no ink left are gone. Pictures, words and solids stay. */
export function eraseThings(things: Thing[], from: Point, to: Point, radius: number): Thing[] {
  let changed = false
  const left = things.flatMap((thing) => {
    if (thing.content || thing.solid) return [thing]
    const { x, y, scale } = thing
    const own = ([px, py]: Point): Point => [(px - x) / scale, (py - y) / scale]
    const strokes = erase(thing.strokes, own(from), own(to), radius / scale)
    if (strokes === thing.strokes) return [thing]
    changed = true
    return strokes.length > 0 ? [{ ...thing, strokes }] : []
  })
  return changed ? left : things
}

/**
 * Removes the picture, words or solid that the eraser started on. Ink on top of them, or a picture
 * behind everything, keeps them safe. Returns the same list if there was nothing to remove.
 */
export function eraseAdded(things: Thing[], [left, top]: Point, radius: number): Thing[] {
  const hit = things.findLast((t) => touches(placeOf(t), { left, top, width: 0, height: 0 }, radius))
  return (hit?.content || hit?.solid) && kindOf(hit) !== 'box' ? things.filter((t) => t !== hit) : things
}

/** The box around all the ink, including the thickness of the lines. */
export function frameOf(strokes: DrawnStroke[]) {
  const boxes = strokes.map(({ points, size }) => {
    const { left, top, right, bottom } = boundsOf(points)
    return [left - size, top - size, right + size, bottom + size]
  })
  const left = Math.min(...boxes.map((b) => b[0]))
  const top = Math.min(...boxes.map((b) => b[1]))
  const width = Math.max(...boxes.map((b) => b[2])) - left
  const height = Math.max(...boxes.map((b) => b[3])) - top
  return { left, top, width, height }
}

/** The biggest closed shape: the part that gets filled and that words sit on. */
export function bodyOf(strokes: DrawnStroke[]) {
  let body: { path: string; stroke: DrawnStroke } | null = null
  let biggest = 0
  for (const stroke of strokes) {
    if (!stroke.shape?.read.closed) continue
    const area = areaOf(stroke.shape.read.points)
    if (area > biggest) {
      biggest = area
      body = { path: outlineOf(stroke.shape), stroke }
    }
  }
  return body
}

/** Glass and soft need a surface, so a drawing made of loose lines cannot have them. */
export function canLook(look: Look, strokes: DrawnStroke[]) {
  return (look !== 'glass' && look !== 'soft') || bodyOf(strokes) !== null
}

/** The colour of its surface: your fill or, without one, what suits the look. */
export function faceOf({ fill, look, strokes, solid }: Pick<Thing, 'fill' | 'look' | 'strokes' | 'solid'>): string | null {
  const body = bodyOf(strokes)
  if (solid) return fill ?? (body?.stroke ?? strokes[0]).color // even loose lines get sides
  if (!body) return null
  if (fill) return fill
  if (look === 'puffy') return body.stroke.color
  if (look === 'metal') return '#c3c9d4'
  if (look === 'soft') return '#eef0f3'
  if (look === 'neon') return '#11131c' // light only glows in the dark
  return null
}

/** What a kind is called. A ready-made square is not an icon, and boxes are for lying behind other things. */
export function kindName({ strokes }: Pick<Thing, 'strokes'>, kind: Kind) {
  if (strokes.length !== 1 || !strokes[0].shape?.ready) return KINDS[kind]
  return { button: 'Button', icon: 'Shape', box: 'Behind' }[kind]
}

const BUTTON_WIDTH = 1.5 // times its height, or wider

/** What you chose or, until then, a guess: a wide closed shape is probably a button. */
export function kindOf({ kind, strokes, content }: Pick<Thing, 'kind' | 'strokes' | 'content'>): Kind {
  // A picture can lie behind everything, just like a box.
  if (content) return content.type === 'picture' && content.behind ? 'box' : 'icon'
  if (kind) return kind
  const body = bodyOf(strokes)
  if (!body) return 'icon'
  const { left, top, right, bottom } = boundsOf(body.stroke.points)
  return right - left >= BUTTON_WIDTH * (bottom - top) ? 'button' : 'icon'
}

/** Size, place and colour of a button's words, in the drawing's own units, to fit its outline. */
export function wordsStyle(thing: Pick<Thing, 'words' | 'fill' | 'look' | 'strokes' | 'solid'>) {
  const { words, fill, look, strokes } = thing
  const body = bodyOf(strokes)
  const frame = frameOf(strokes)
  const box = body ? frameOf([body.stroke]) : frame
  const letters = Math.max(words.length, 4)
  const face = faceOf(thing)
  // Neon letters glow in your colour, and so does ink on clear glass or a pale surface.
  const ownInk = !thing.solid && (look === 'neon' || (!fill && (look === 'glass' || look === 'soft')))
  return {
    x: box.left + box.width / 2,
    y: box.top + box.height / 2,
    // Most letters are a little over half as wide as they are tall.
    size: Math.min(box.height * 0.36, (box.width * 0.74) / (letters * 0.56)),
    color: ownInk || !face ? strokes[0].color : readableOn(face),
  }
}

/** Resizes from the bottom right corner, so the top left corner stays where it is. */
export function resize(thing: Thing, wantedScale: number): Thing {
  const box = ownFrame(thing)
  const scale = Math.max(wantedScale, SMALLEST / Math.max(box.width, box.height))
  return {
    ...thing,
    scale,
    x: thing.x + box.left * (thing.scale - scale),
    y: thing.y + box.top * (thing.scale - scale),
  }
}

const PAGE_WIDTH = 1024 // the same as in PageFrame

/** Words that grow or shrink stay put on the side they line up with, and do not slide off the page. */
export function refit(thing: Thing, content: Extract<Content, { type: 'text' }>, scale = thing.scale): Thing {
  const before = placeOf(thing)
  const grown = content.width * scale - before.width
  const share = { left: 0, center: 0.5, right: 1 }[content.align ?? 'left']
  const x = thing.x - grown * share
  const wasOnPage = before.left >= 0 && before.left + before.width <= PAGE_WIDTH
  const furthest = Math.max(0, PAGE_WIDTH - content.width * scale)
  return { ...thing, content, scale, x: wasOnPage ? Math.min(Math.max(0, x), furthest) : x }
}

const STRAIGHT = 3 // degrees; this close to straight, it is

/** Turned this far around its middle. It snaps when it is almost straight. */
export function spin(thing: Thing, degrees: number): Thing {
  const round = ((((degrees + 180) % 360) + 360) % 360) - 180
  const near = Math.round(round / 90) * 90
  const turn = Math.round(Math.abs(round - near) <= STRAIGHT ? near : round)
  return { ...thing, turn: turn === 0 ? undefined : turn }
}
