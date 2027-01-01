import { resizeRoute } from '../motion/routes'
import { squeeze } from '../draw/shapes'
import { areaOf, boundsOf } from '../shape/geometry'
import { foldedHeight, partsOf } from './folds'
import { sizeOfWords } from './fonts'
import { readyOf, stretch, stretches } from './readyShapes'
import { PAGE_WIDTH, type Slide } from './site'
import type { Measure } from './templates'
import { bodyOf, kindOf, placeOf, type Content, type Thing } from './things'

/**
 * A slide for a phone. You draw for a big screen; on a small one everything would be a third of the
 * size. So here it gets a new place: what was side by side goes below each other, words get a size
 * that can be read, and what belongs together stays together.
 */
export const PHONE_WIDTH = 390 // a common phone, in page units; it is scaled to the real one
const SIDE = 24
const ROOM = PHONE_WIDTH - 2 * SIDE

type Box = { left: number; top: number; width: number; height: number }
type Align = 'left' | 'center'
/** Something with a size that still needs a place. */
type Laid = { width: number; height: number; at: (left: number, top: number) => Thing[] }
type Piece = {
  box: Box // where it was
  is: 'words' | 'button' | 'visual' | 'card'
  heading?: boolean
  middle?: boolean // words that were lined up in the middle
  bleeds?: boolean // from one side of the screen to the other
  lay: (room: number, align: Align, region: Box) => Laid
}
/** Pieces that belong below each other, such as a photo and what it says about it. */
type Group = { box: Box; pieces: Piece[] }
type Row = { groups: Group[]; as: 'beside' | 'wrapped' | 'stack' }

/** The room that the shapes of a template need below the words. */
const ART_ROOM: Partial<Record<string, number>> = { wall: 293, side: 195, strip: 98, flower: 170, corners: 90, sunrise: 150, gather: 293, frame: 262 }

const right = (b: Box) => b.left + b.width
const bottom = (b: Box) => b.top + b.height
const middle = (b: Box) => b.left + b.width / 2
const area = (b: Box) => b.width * b.height
const clamp = (n: number, least: number, most: number) => Math.min(most, Math.max(least, n))
const around = (boxes: Box[]): Box => {
  const left = Math.min(...boxes.map((b) => b.left))
  const top = Math.min(...boxes.map((b) => b.top))
  return { left, top, width: Math.max(...boxes.map(right)) - left, height: Math.max(...boxes.map(bottom)) - top }
}
/** How far two stretches of a line lie over each other; below 0 is the gap between them. */
const shared = (a: number, aSize: number, b: number, bSize: number) => Math.min(a + aSize, b + bSize) - Math.max(a, b)
const across = (a: Box, b: Box) => shared(a.left, a.width, b.left, b.width)
const down = (a: Box, b: Box) => shared(a.top, a.height, b.top, b.height)
/** The part of the smaller one that lies on the other. */
const overlap = (a: Box, b: Box) =>
  (Math.max(0, across(a, b)) * Math.max(0, down(a, b))) / Math.max(1, Math.min(area(a), area(b)))

/** Joins everything that has to do with each other, also by way of something else. */
function joined<T>(items: T[], belong: (a: T, b: T) => boolean): T[][] {
  const sets: T[][] = []
  for (const item of items) {
    const meets = sets.filter((set) => set.some((other) => belong(other, item)))
    for (const set of meets) sets.splice(sets.indexOf(set), 1)
    sets.push([...meets.flat(), item])
  }
  return sets
}

/** Everywhere that something with a path gets to. */
function reachOf(thing: Thing): Box | null {
  if (!thing.route) return null
  const own = placeOf(thing)
  const { left, top, right: far, bottom: low } = boundsOf(thing.route.points)
  return { left: own.left + left, top: own.top + top, width: own.width + far - left, height: own.height + low - top }
}

/** A path made for a wide slide gets smaller, so that nothing leaves the screen for long. */
function keepInside(thing: Thing): Thing {
  const reach = reachOf(thing)
  if (!reach) return thing
  const own = placeOf(thing)
  const over = [own.left / Math.max(1, own.left - reach.left), (PHONE_WIDTH - right(own)) / Math.max(1, right(reach) - right(own))]
  const by = Math.min(1, ...over.map((share) => Math.max(0.15, share)))
  return by < 1 ? { ...thing, route: resizeRoute(thing.route!, by) } : thing
}

const isText = (t: Thing) => t.content?.type === 'text'
const isButton = (t: Thing) => !t.content && kindOf(t) === 'button'
/** Loose ink: not a button, and nothing ready-made. */
const isInk = (t: Thing) => !t.content && !t.solid && !readyOf(t) && !isButton(t)

const isShape = (t: Thing) => !t.content && kindOf(t) === 'icon' && readyOf(t) !== null

/** Whether this has a surface with square corners that other things can lie on. */
function isSurface(thing: Thing) {
  if (thing.content) return thing.content.type === 'picture'
  if (thing.solid || isButton(thing)) return false
  const ready = readyOf(thing)
  if (ready) return ready !== 'circle' && ready !== 'pill'
  const body = bodyOf(thing.strokes)
  if (!body) return false
  const own = placeOf({ ...thing, x: 0, y: 0, scale: 1 })
  return areaOf(body.stroke.shape!.read.points) > area(own) * 0.72
}

/** Moves and scales a thing so that its top left corner is here. */
function put(thing: Thing, left: number, top: number, by = 1): Thing {
  const scale = thing.scale * by
  const at = placeOf({ ...thing, x: 0, y: 0, scale })
  const { route } = thing
  return { ...thing, scale, x: left - at.left, y: top - at.top, ...(route && { route: resizeRoute(route, by) }) }
}

/** Makes a surface exactly this big, whatever shape it had. */
function fill(thing: Thing, { left, top, width, height }: Box): Thing {
  if (thing.content) return { ...thing, content: { ...thing.content, width, height }, scale: 1, x: left, y: top }
  if (stretches(thing)) return put(stretch(thing, width, height), left, top)
  const was = placeOf(thing)
  return put({ ...thing, strokes: squeeze(thing.strokes, width / was.width, height / was.height) }, left, top)
}

/** Big words shrink a lot and small ones grow a little, so both can be read on a phone. */
export function phoneWords(size: number) {
  if (size <= 16) return Math.max(14, size)
  return Math.round(size <= 24 ? 16 + (size - 16) / 4 : Math.min(64, 18 + (size - 24) * 0.5))
}

type Text = Extract<Content, { type: 'text' }>

function layWords(thing: Thing, content: Text, measure: Measure, room: number, align: Align): Laid {
  const how = { ...content, align, line: content.line && Math.max(content.line, 1.05) }
  let size = phoneWords(sizeOfWords(content) * thing.scale)
  let text = content.text
  if (content.folds) {
    text = partsOf(text).map(({ question, answer }) => `${question}\n${answer.replace(/[ \t]*\n/g, ' ')}`).join('\n\n')
    const height = foldedHeight(text, size, (answer) => measure({ ...how, folds: undefined, text: answer, size, room: room - 2 * size }).height)
    return { width: room, height, at: (left, top) => [{ ...thing, scale: 1, x: left, y: top, content: { ...how, text, size, room, width: room, height } }] }
  }
  const sized = () => measure({ ...how, text, size, room })
  // Line breaks were made for a wide slide. Where they no longer fit, the words find their own.
  if (measure({ ...how, text, size, room: 4000 }).width > room) text = text.replace(/(\S)[ \t]*\n(?=\S)/g, '$1 ')
  // The longest word has to fit on a line.
  const longest = Math.max(...text.split(/\s+/).map((word) => measure({ ...how, text: word, size, room: 4000 }).width))
  if (longest > room) size = Math.floor((size * room) / longest)
  const { width, height } = sized()
  return {
    width: Math.min(width, room),
    height,
    at: (left, top) => [
      { ...thing, scale: 1, x: left, y: top, content: { ...how, text, size, room, width: Math.min(width, room), height } },
    ],
  }
}

const TALLEST = 460

function layThing(thing: Thing, room: number, region: Box): Laid {
  const { width, height } = placeOf(thing)
  const isPicture = thing.content?.type === 'picture'
  let wide = Math.min(width, room)
  if (isPicture && (width > region.width * 0.7 || wide > room * 0.8)) wide = room
  // Easy to hit with a finger, and not bigger than that needs.
  if (isButton(thing)) wide = Math.min(room, width * (height < 48 ? 48 / height : clamp(56 / height, 0.72, 1)))
  if (!isPicture && width > room && height >= 40 && stretches(thing)) {
    const tall = isButton(thing) ? clamp(height, 48, 64) : Math.min(height, 120)
    return { width: room, height: tall, at: (left, top) => [fill(thing, { left, top, width: room, height: tall })] }
  }
  const by = Math.min(wide / width, TALLEST / height)
  return { width: width * by, height: height * by, at: (left, top) => [put(thing, left, top, by)] }
}

/** Things that only make sense together, such as ink on a photo. They keep their places, seen from each other. */
function layTogether(things: Thing[], room: number, region: Box): Laid {
  const box = around(things.map(placeOf))
  const fills = box.width > region.width * 0.8 // across its card, and a card is wider on a phone
  const by = Math.min(fills ? 2 : 1, room / box.width, TALLEST / box.height)
  return {
    width: box.width * by,
    height: box.height * by,
    at: (left, top) =>
      things.map((thing) => {
        const own = placeOf(thing)
        return put(thing, left + (own.left - box.left) * by, top + (own.top - box.top) * by, by)
      }),
  }
}

/** Takes the things on a slide or a card apart into pieces that can each get a new place. */
function piecesOf(things: Thing[], region: Box, measure: Measure): Piece[] {
  const box = new Map(things.map((t) => [t, placeOf(t)]))
  const at = (t: Thing) => box.get(t)!

  // What lies on a card goes with it. On cards in cards, it belongs to the smallest.
  const surfaces = things.filter((t) => isSurface(t) && at(t).width >= 200 && at(t).height >= 80)
  const on = new Map<Thing, Thing[]>()
  const parent = new Map<Thing, Thing>()
  for (const [i, thing] of things.entries()) {
    const holds = surfaces.filter(
      (s) =>
        s !== thing &&
        area(at(s)) > area(at(thing)) &&
        overlap(at(s), at(thing)) > 0.8 &&
        (kindOf(s) === 'box' || things.indexOf(s) < i),
    )
    const nearest = holds.sort((a, b) => area(at(a)) - area(at(b)))[0]
    if (!nearest) continue
    parent.set(thing, nearest)
    on.set(nearest, [...(on.get(nearest) ?? []), thing])
  }
  const everythingOn = (t: Thing): Thing[] => (on.get(t) ?? []).flatMap((c) => [c, ...everythingOn(c)])
  // With only ink on it, it is one picture and not a card.
  const isCard = (t: Thing) => everythingOn(t).some((c) => isText(c) || isButton(c))
  const cards = things.filter((t) => isCard(t) && !parentIn(t, (p) => !isCard(p)))
  function parentIn(t: Thing, test: (p: Thing) => boolean): boolean {
    const p = parent.get(t)
    return p !== undefined && (test(p) || parentIn(p, test))
  }
  const inCard = (t: Thing) => parentIn(t, isCard)

  const loose = things.filter((t) => !isCard(t) && !inCard(t))
  const belong = (a: Thing, b: Thing) => {
    const [p, q] = [at(a), at(b)]
    if (parent.get(a) === b || parent.get(b) === a) return true
    // What circles around something, or around the same spot, stays around it.
    const [round, other] = [reachOf(a) ?? reachOf(b), reachOf(a) ? (reachOf(b) ?? q) : p]
    if (round && !isText(a) && !isText(b) && overlap(round, other) > 0.5) return true
    if (isInk(a) && isInk(b)) return across(p, q) > -28 && down(p, q) > -28
    if (isInk(a) || isInk(b)) {
      const [ink, other] = isInk(a) ? [p, q] : [q, p]
      // A line under words does not touch them.
      const underlines = ink.height < 40 && across(ink, other) > ink.width * 0.7 && down(ink, other) > -16
      return overlap(p, q) > 0.3 || underlines
    }
    if (isText(a) && isText(b)) return false
    // Shapes that touch each other are one picture.
    if (isShape(a) && isShape(b)) return overlap(p, q) > 0.01
    return overlap(p, q) > (isText(a) || isText(b) ? 0.5 : 0.3)
  }

  const single = (thing: Thing): Piece => {
    const { content } = thing
    const own = at(thing)
    if (content?.type === 'text') {
      const centered = Math.abs(middle(own) - middle(region)) < region.width * 0.04 && own.left - region.left > region.width * 0.08
      return {
        box: own,
        is: 'words',
        heading: content.font === 'heading',
        middle: content.align === 'center' || (content.align === undefined && centered),
        lay: (room, align) => layWords(thing, content, measure, room, align),
      }
    }
    return {
      box: own,
      is: isButton(thing) ? 'button' : 'visual',
      bleeds: isSurface(thing) && own.width >= PAGE_WIDTH * 0.95,
      lay: (room, _, within) => layThing(thing, room, within),
    }
  }

  const pieces = joined(loose, belong).flatMap((set): Piece[] => {
    if (set.length === 1) return [single(set[0])]
    const whole = around(set.map(at))
    const by = Math.min(1, ROOM / whole.width)
    // Nobody can read words that small, so then every part gets its own place.
    const tooSmall = set.some((t) => {
      const size = t.content?.type === 'text' ? sizeOfWords(t.content) * t.scale : Infinity
      return size * by < Math.min(13, size)
    })
    if (tooSmall) return set.map(single)
    return [{ box: whole, is: 'visual', lay: (room, _, within) => layTogether(set, room, within) }]
  })

  return [
    ...pieces,
    ...cards
      .filter((t) => !inCard(t))
      .map((card): Piece => {
        const own = at(card)
        const children = everythingOn(card)
        const bleeds = own.width >= PAGE_WIDTH * 0.95
        return {
          box: own,
          is: 'card',
          bleeds,
          lay: (room) => {
            const inside = arrange(piecesOf(children, own, measure), own, room - 2 * SIDE)
            const content = around(children.map(at))
            const least = card.content ? Math.min(TALLEST, (room * own.height) / own.width) : 0
            const height = Math.max(least, inside.height + 2 * SIDE + (bleeds ? SIDE : 4))
            // Words at the bottom of a photo stay at the bottom.
            const spare = own.height - content.height
            const share = spare > 1 ? clamp((content.top - own.top) / spare, 0, 1) : 0.5
            const from = SIDE + (height - 2 * SIDE - inside.height) * (card.content ? share : 0.5)
            return {
              width: room,
              height,
              at: (left, top) => [fill(card, { left, top, width: room, height }), ...inside.at(left + SIDE, top + from)],
            }
          },
        }
      }),
  ]
}

/** Puts what is close together and lined up in one group, starting with what is closest. */
function groupsOf(pieces: Piece[]): Group[] {
  const groups: Group[] = pieces.map((piece) => ({ box: piece.box, pieces: [piece] }))
  // Buttons in rows and columns are read row by row.
  const inRow = (piece: Piece) => pieces.some((p) => p !== piece && p.is === 'button' && down(p.box, piece.box) > piece.box.height / 2)
  const inGrid = (a: Piece, b: Piece) => a.is === 'button' && b.is === 'button' && inRow(a) && inRow(b)
  const pairs = pieces
    .flatMap((a) => pieces.map((b) => ({ a, b, gap: b.box.top - bottom(a.box) })))
    .filter(({ a, b, gap }) => {
      if (a === b || a.is === 'card' || b.is === 'card' || a.bleeds || b.bleeds || inGrid(a, b) || gap < -12 || gap > 44) return false
      const lined = [a.box.left - b.box.left, middle(a.box) - middle(b.box)].some((d) => Math.abs(d) < 20)
      return lined && across(a.box, b.box) > 0
    })
    .sort((one, other) => one.gap - other.gap)
  const visuals = (g: Group) => g.pieces.filter((p) => p.is === 'visual').length
  for (const { a, b } of pairs) {
    const [one, other] = [a, b].map((p) => groups.find((g) => g.pieces.includes(p))!)
    // Two photos below each other each have words of their own.
    if (one === other || visuals(one) + visuals(other) > 1) continue
    groups.splice(groups.indexOf(other), 1)
    one.pieces = [...one.pieces, ...other.pieces].sort((p, q) => p.box.top - q.box.top)
    one.box = around(one.pieces.map((p) => p.box))
  }
  return groups
}

/** The order you would read them in: row by row, and in a row from left to right. */
function rowsOf(groups: Group[]): Row[] {
  if (groups.length < 2) return groups.length ? [{ groups, as: 'stack' }] : []
  const cut = (all: Group[], by: 'down' | 'across') => {
    const [over, side] = by === 'down' ? [down, 'height' as const] : [across, 'width' as const]
    const parts = joined(all, (a, b) => over(a.box, b.box) > 0.3 * Math.min(a.box[side], b.box[side]))
    const start = (part: Group[]) => Math.min(...part.map((g) => (by === 'down' ? g.box.top : g.box.left)))
    return parts.sort((a, b) => start(a) - start(b))
  }
  const rows = cut(groups, 'down')
  if (rows.length > 1) return rows.flatMap(rowsOf)
  const columns = cut(groups, 'across')
  if (columns.length === 1) {
    return [...groups].sort((a, b) => a.box.top - b.box.top).map((g) => ({ groups: [g], as: 'stack' }))
  }
  if (columns.every((c) => c.length === 1)) {
    const all = columns.flat()
    // A small picture with words beside it stays that way, also when there are a few of them in a row.
    const isIcon = ({ box, pieces }: Group) => pieces.length === 1 && pieces[0].is === 'visual' && box.width <= 120
    const isBeside = (g: Group, i: number) =>
      i % 2 === 0 ? isIcon(g) : g.pieces.every((p) => p.is === 'words') && g.box.left - right(all[i - 1].box) < 60
    if (all.length % 2 === 0 && all.every(isBeside)) {
      return all.flatMap((g, i): Row[] => (i % 2 ? [] : [{ groups: [g, all[i + 1]], as: 'beside' }]))
    }
    const isSmall = ({ box, pieces: [p, ...more] }: Group) => more.length === 0 && p.is !== 'card' && box.width <= (p.is === 'button' ? 280 : 230) && box.height <= 220
    if (all.every(isSmall)) return [{ groups: all, as: 'wrapped' }]
  }
  return columns.flatMap(rowsOf)
}

/** One below the other. */
function stackUp(parts: Laid[], gaps: (i: number) => number, align: Align): Laid {
  const tops: number[] = []
  let height = 0
  for (const [i, part] of parts.entries()) {
    if (i > 0) height += gaps(i)
    tops.push(height)
    height += part.height
  }
  const width = Math.max(0, ...parts.map((p) => p.width))
  return {
    width,
    height,
    at: (left, top) =>
      parts.flatMap((p, i) => p.at(left + (align === 'center' ? (width - p.width) / 2 : 0), top + tops[i])),
  }
}

function layGroup({ pieces }: Group, room: number, align: Align, region: Box): Laid {
  const gap = (i: number) => clamp((pieces[i].box.top - bottom(pieces[i - 1].box)) * 0.75, 10, 24)
  return stackUp(pieces.map((p) => p.lay(room, align, region)), gap, align)
}

function layRow({ groups, as }: Row, room: number, align: Align, region: Box): Laid {
  if (as === 'stack') {
    const [group] = groups
    const [first] = group.pieces
    if (!first.bleeds || room !== ROOM) return layGroup(group, room, align, region)
    const wide = first.lay(PHONE_WIDTH, align, region)
    // It is laid from the side of the screen, whatever is around it.
    return { ...wide, width: room, at: (left, top) => wide.at(left - SIDE, top) }
  }
  if (as === 'beside') {
    const [icon, words] = groups
    const picture = layGroup(icon, 72, 'left', region)
    const text = layGroup(words, room - picture.width - 16, 'left', region)
    const height = Math.max(picture.height, text.height)
    return {
      width: room,
      height,
      at: (left, top) => [
        ...picture.at(left, top + (text.height > picture.height * 1.6 ? 2 : (height - picture.height) / 2)),
        ...text.at(left + picture.width + 16, top + (height - text.height) / 2),
      ],
    }
  }
  // Small things stay next to each other, for as long as there is room.
  const GAP = 12
  const lay = (within: number) => groups.map((g) => layGroup(g, within, align, region))
  const total = (parts: Laid[]) => parts.reduce((sum, p) => sum + p.width, GAP * (parts.length - 1))
  let parts = lay(room)
  const squeezed = (room - GAP * (groups.length - 1)) / (total(parts) - GAP * (groups.length - 1))
  const noWords = groups.every((g) => g.pieces.every((p) => p.is !== 'words'))
  if (noWords && squeezed < 1 && squeezed > 0.7) parts = parts.map((p, i) => layGroup(groups[i], p.width * squeezed, align, region))
  // Buttons of one size go two by two.
  const widest = Math.max(...parts.map((p) => p.width))
  const half = (room - GAP) / 2
  const sameSize = parts.every((p) => p.width > widest * 0.8) && groups.every((g) => g.pieces.every((p) => p.is === 'button'))
  if (sameSize && groups.length % 2 === 0 && total(parts) > room && widest > half && half / widest > 0.7) {
    parts = parts.map((p, i) => layGroup(groups[i], (p.width * half) / widest, align, region))
  }
  const lines: Laid[][] = [[]]
  for (const [i, part] of parts.entries()) {
    // A name with a menu beside it: the name gets a line of its own.
    const afterName = i === 1 && groups[0].pieces[0].heading && total(parts) > room
    if (afterName) lines.push([])
    if (lines.at(-1)!.length && total([...lines.at(-1)!, part]) > room + 1) lines.push([])
    lines.at(-1)!.push(part)
  }
  const asLine = (line: Laid[]): Laid => {
    const height = Math.max(...line.map((p) => p.height))
    return {
      width: total(line),
      height,
      at: (left, top) => {
        let next = left
        return line.flatMap((p) => {
          const things = p.at(next, top + (height - p.height) / 2)
          next += p.width + GAP
          return things
        })
      },
    }
  }
  return stackUp(lines.map(asLine), () => GAP, align)
}

/** Gives all the pieces a place in a column this wide. */
function arrange(pieces: Piece[], region: Box, room: number): Laid {
  // Everything lines up on the same side, or it would look messy on a small screen.
  const words = pieces.filter((p) => p.is === 'words')
  const inMiddle = (p: Piece) => (p.is === 'words' ? p.middle : Math.abs(middle(p.box) - middle(region)) < region.width * 0.04)
  const voters = words.length ? words : pieces.filter((p) => p.is !== 'card')
  const weight = (some: Piece[]) => some.reduce((sum, p) => sum + area(p.box), 0) // a heading counts for more than a small line
  const align: Align = weight(voters.filter(inMiddle)) > weight(voters) / 2 ? 'center' : 'left'

  const rows = rowsOf(groupsOf(pieces))
  const only = (row: Row, test: (p: Piece) => boolean | undefined) => row.groups.every((g) => g.pieces.every(test))
  const gap = (i: number) => {
    if (only(rows[i], (p) => p.is === 'card') && only(rows[i - 1], (p) => p.is === 'card')) return 14
    return only(rows[i - 1], (p) => p.heading) ? 24 : 34
  }
  const laid = stackUp(rows.map((row) => layRow(row, room, align, region)), gap, align)
  return { ...laid, width: room, at: (left, top) => laid.at(left + (align === 'center' ? (room - laid.width) / 2 : 0), top) }
}

export type PhoneSlide = {
  things: Thing[]
  height: number // of the whole slide or, on the sample website, of what you added to it
}

/** Whether a slide only shows a drawing. That is one picture, so its parts stay where you drew them. */
const isDrawing = (things: Thing[]) => things.some(isInk) && !things.some((t) => t.content || isButton(t))

/** What a slide looks like on a phone, or null when it stays as you drew it, only smaller. */
export function phoneSlide(slide: Slide, all: Thing[], measure: Measure, first = false): PhoneSlide | null {
  // Everything gets another place, so a card that was turned would no longer fit what is on it.
  const things = all.filter((t) => t.slide === slide.id).map((t) => (t.turn && (isText(t) || kindOf(t) === 'box' || isButton(t)) ? { ...t, turn: undefined } : t))
  if (slide.asDrawn || slide.backdrop || isDrawing(things)) return null
  const isSample = slide.ground !== 'empty'
  if (things.length === 0) return isSample ? { things, height: 0 } : null

  const region: Box = { left: 0, top: 0, width: PAGE_WIDTH, height: slide.height }
  // What fills the whole slide is its background.
  const isBackground = (t: Thing) => {
    const { width, height } = placeOf(t)
    return !isSample && isSurface(t) && width > PAGE_WIDTH * 0.8 && height > slide.height * 0.75
  }
  const backgrounds = things.filter(isBackground)
  const rest = things.filter((t) => !isBackground(t))
  if (rest.length === 0) return null

  const laid = arrange(piecesOf(rest, region, measure), region, ROOM)
  const order = (list: Thing[]) => list.sort((a, b) => things.findIndex((t) => t.id === a.id) - things.findIndex((t) => t.id === b.id))
  if (isSample) return { things: order(laid.at(0, 0)), height: Math.ceil(laid.height) }

  const above = first ? 96 : slide.design?.art === 'corners' ? 104 : 60
  const below = 60 + (slide.design ? (ART_ROOM[slide.design.art] ?? 0) : 0)
  const least = backgrounds.length ? 560 : 360 // a photo behind everything has to be seen
  const height = Math.ceil(Math.max(least, above + laid.height + below))
  // On a photo, the words stay where they were: at the top, in the middle or at the bottom.
  const was = around(rest.map(placeOf))
  const share = backgrounds.length ? clamp(was.top / Math.max(1, slide.height - was.height), 0, 1) : 0.5
  const top = above + (height - above - below - laid.height) * share
  const back = backgrounds.map((t) => {
    const edge = placeOf(t).width > PAGE_WIDTH * 0.97 ? 0 : 10
    return fill(t, { left: edge, top: edge, width: PHONE_WIDTH - 2 * edge, height: height - 2 * edge })
  })
  return { things: order([...back, ...laid.at(SIDE, top).map(keepInside)]), height }
}
