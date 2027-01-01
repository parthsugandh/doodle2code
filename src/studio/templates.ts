import { contrast } from '../draw/color'
import { circleAround } from '../motion/routes'
import { paletteOf, styleOf, type ArtName, type Design, type Look, type Palette } from './designs'
import { fontReady, type WordStyle } from './fonts'
import { HOME_LAYOUTS, type HomeLayout } from './homeLayouts'
import { createShape, reshape, readyOf, type ReadyShape } from './readyShapes'
import { changeSlide, SLIDE_HEIGHT, type Site } from './site'
import { createContent, kindOf, placeOf, refit, spin, type Thing } from './things'

type Size = { width: number; height: number }
export type Measure = (words: WordStyle & { text: string }) => Size
export type Color = 'paper' | 'ink' | 'quiet' | 'main' | 'card'

/** Something with a known size that still needs a place. */
export type Block = Size & { gap: number; at: (left: number, top: number) => Thing[] }
type Align = 'left' | 'center'

export type Kit = {
  title: (text: string, size?: number, align?: Align, color?: Color) => Block
  text: (text: string, size?: number, align?: Align, color?: Color) => Block
  /** Short lines below each other, with room in between. */
  lines: (text: string, size?: number) => Block
  /** A note in handwriting. */
  hand: (text: string, size?: number, align?: Align, color?: Color) => Block
  /** Questions that open and close. With colors, by number, they are numbered steps. */
  folds: (text: string, size: number, width: number, chips?: number[]) => Block
  /** A few big lines that light up while you scroll. */
  say: (text: string) => Block
  button: (words: string, outline?: boolean, color?: Color) => Block
  /** A button that looks drawn by hand, in one of the mosaic's colors or another one. */
  wobbly: (words: string, kind: 1 | 2 | 3 | 4, color: number | Color, width: number, height: number) => Block
  box: (left: number, top: number, width: number, height: number, color?: number) => Thing
  /** The color for words that is easiest to read on this color of the mosaic. */
  on: (color: number) => Color
  dot: (size: number) => Block
  /** A shape from the mosaic in one of its colors, by number. */
  bit: (ready: ReadyShape, left: number, top: number, size: number | [width: number, height: number], color: number | Color) => Thing
  /** Goes round and round this spot. */
  orbit: (thing: Thing, around: [x: number, y: number]) => Thing
  /** Turns a card, together with what is on it. */
  lean: (things: Thing[], degrees: number) => Thing[]
  nth: number // 0 the first time it is on a website, and so on
  row: (...blocks: Block[]) => Block
  /** Puts blocks below each other. `left` is their left side or, for the center, their middle. */
  stack: (blocks: Block[], left: number, from: { top: number } | { middle: number }, align?: Align) => Thing[]
}

export type LayoutName = HomeLayout | 'wall' | 'statement' | 'bright' | 'opening' | 'welcome' | 'cards' | 'steps' | 'numbers' | 'quote' | 'prices' | 'contact'
export type Layout = {
  name: string
  art: ArtName
  look: Look
  height?: number
  make: (kit: Kit) => Thing[]
}

const LEFT = 72
const MIDDLE = 512
const CARD = 280
const CARDS = [LEFT, LEFT + 300, LEFT + 600]

/** Whole slides to start from. Everything on them can be moved, changed and taken away, as if you made it yourself. */
export const LAYOUTS: Record<LayoutName, Layout> = {
  wall: {
    name: 'Mosaic',
    art: 'wall',
    look: { palette: 'mosaic', style: 'modern' },
    make: ({ stack, title, text, button }) => [
      ...stack([title('Say hello\nin two lines', 72)], LEFT, { top: 88 }),
      ...stack([text('Who you are and what\nyou do, in a few words.', 20)], LEFT, { middle: 330 }),
      ...stack([button('Get started')], 766, { middle: 330 }),
    ],
  },
  statement: {
    name: 'Statement',
    art: 'flower',
    look: { palette: 'mosaic', style: 'modern' },
    make: ({ stack, say }) =>
      stack([say('Say why you do it.\nA few honest lines,\nin your own words.\nThey light up while\nsomeone scrolls.')], LEFT, { middle: 360 }),
  },
  bright: {
    name: 'Bright cards',
    art: 'plain',
    look: { palette: 'ink', style: 'modern' },
    make: ({ stack, title, text, box, bit }) => [
      ...stack([title('What we do', 64)], LEFT, { top: 72 }),
      ...CARDS.flatMap((left, i) => [
        box(left, 200, CARD, 440),
        bit('rounded', left + 14, 214, [CARD - 28, 196], i),
        bit((['flower', 'star', 'arch'] as const)[i], left + CARD / 2 - 62, 250, 124, i === 0 ? 4 : i - 1),
        ...stack([title(['First thing', 'Second thing', 'Third thing'][i], 30), text('Explain it in two\nor three short lines,\nin plain words.', 19)], left + 28, {
          top: 438,
        }),
      ]),
    ],
  },
  opening: {
    name: 'Opening',
    art: 'side',
    look: { palette: 'blue', style: 'modern' },
    make: ({ stack, title, text, button }) =>
      stack(
        [title('One clear line\nabout what\nyou do', 72), text('Who it is for, and why it helps them.'), button('Get started')],
        LEFT,
        { middle: 360 },
      ),
  },
  welcome: {
    name: 'Welcome',
    art: 'strip',
    look: { palette: 'cobalt', style: 'bold' },
    make: ({ stack, title, text, button, row }) =>
      stack(
        [
          title('Good to see you', 84, 'center'),
          text('Say in one or two lines what people can do here.', 24, 'center'),
          row(button('Look around'), button('Contact us', true)),
        ],
        MIDDLE,
        { middle: 296 },
        'center',
      ),
  },
  cards: {
    name: 'Three cards',
    art: 'plain',
    look: { palette: 'mint', style: 'friendly' },
    make: ({ stack, title, text, box, dot }) => [
      ...stack([title('What we do', 60)], LEFT, { top: 84 }),
      ...CARDS.flatMap((left, i) => [
        box(left, 232, CARD, 370),
        ...stack(
          [dot(56), title(['First thing', 'Second thing', 'Third thing'][i], 30), text('Explain it in two\nor three short lines,\nin plain words.', 19)],
          left + 30,
          { top: 268 },
        ),
      ]),
    ],
  },
  steps: {
    name: 'Steps',
    art: 'corners',
    look: { palette: 'rose', style: 'classic' },
    make: ({ stack, title, text }) => [
      ...stack([title('How it works', 60)], LEFT, { top: 84 }),
      ...CARDS.flatMap((left, i) =>
        stack(
          [
            title(`${i + 1}`, 88, 'left', 'main'),
            title(['Get in touch', 'We make a plan', 'It goes live'][i], 28),
            text(['Tell us what\nyou need.', 'You see it before\nwe start.', 'And we stay\naround to help.'][i], 19),
          ],
          left,
          { top: 210 },
        ),
      ),
    ],
  },
  numbers: {
    name: 'Numbers',
    art: 'sunrise',
    look: { palette: 'sun', style: 'bold' },
    make: ({ stack, title, text }) => [
      ...stack([title('In numbers', 60, 'center')], MIDDLE, { top: 84 }, 'center'),
      ...[212, 512, 812].flatMap((middle, i) =>
        stack(
          [title(['12', '340', '24/7'][i], 96, 'center'), text(['years of work', 'happy customers', 'here for you'][i], 20, 'center')],
          middle,
          { top: 218 },
          'center',
        ),
      ),
    ],
  },
  quote: {
    name: 'Quote',
    art: 'flower',
    look: { palette: 'night', style: 'classic' },
    make: ({ stack, title, text }) =>
      stack(
        [title('“Something kind\na customer said\nabout you.”', 62), text('Their name, and where they work', 20)],
        LEFT,
        { middle: 360 },
      ),
  },
  prices: {
    name: 'Prices',
    art: 'tiles',
    look: { palette: 'stone', style: 'modern' },
    make: ({ stack, title, text, button, box }) => [
      ...stack([title('Pick a plan', 60, 'center')], MIDDLE, { top: 70 }, 'center'),
      ...CARDS.flatMap((left, i) => [
        box(left, 196, CARD, 430),
        ...stack(
          [
            title(['Small', 'Medium', 'Large'][i], 26, 'center'),
            title(['$10', '$25', '$60'][i], 68, 'center'),
            text('What you get\nfor this price,\nline by line.', 19, 'center'),
            button('Choose', i !== 1),
          ],
          left + CARD / 2,
          { top: 232 },
          'center',
        ),
      ]),
    ],
  },
  contact: {
    name: 'Contact',
    art: 'corners',
    look: { palette: 'blue', style: 'friendly' },
    make: ({ stack, title, text, button }) =>
      stack(
        [
          title('Let’s talk', 92, 'center'),
          text('Tell us what you have in mind.\nWe answer within a day.', 24, 'center'),
          button('Write to us'),
        ],
        MIDDLE,
        { middle: 350 },
        'center',
      ),
  },
  ...HOME_LAYOUTS,
}
export const LAYOUT_NAMES = Object.keys(LAYOUTS) as LayoutName[]

/** The colors for words. A bright main color can be fine for a button and still too light to read. */
const forWords = (palette: Palette) => ({ ...palette, main: palette.mainWords ?? palette.main })

const easiest = (palette: Palette, under: string) =>
  (['ink', 'paper', 'card'] as const).reduce((best, next) => (contrast(palette[next], under) > contrast(palette[best], under) ? next : best))

/** The letters of a style have to be there before anything can be measured. */
export async function styleReady(look: Look) {
  const { heading, body } = styleOf(look)
  await Promise.all([
    fontReady({ font: 'heading', face: heading, text: '' }),
    fontReady({ font: 'body', face: body, text: '' }),
    fontReady({ font: 'body', face: HAND, text: '' }),
  ])
}

const HAND = 'caveat'

/** Other words for some of those in a template. */
export type OtherWords = Record<string, string>

/** The things of a template, on a slide. */
export function makeLayout(name: LayoutName, look: Look, slide: string, measure: Measure, other: OtherWords = {}, nth = 0): Thing[] {
  const colors = paletteOf(look)
  const style = styleOf(look)

  const words = (own: string, how: WordStyle, color: Color): Block => {
    const text = other[own] ?? own
    const size = measure({ text, ...how })
    const content = { type: 'text' as const, text, ...how, ...size, color: forWords(colors)[color] }
    return {
      ...size,
      gap: how.font === 'heading' ? 22 : 34,
      at: (left, top) => [createContent(content, slide, [left + size.width / 2, top + size.height / 2])],
    }
  }
  const shape = (width: number, height: number, how: Omit<Parameters<typeof createShape>[0], 'width' | 'height'>): Block => ({
    width,
    height,
    gap: 24,
    at: (left, top) => [createShape({ ...how, width, height }, slide, [left + width / 2, top + height / 2])],
  })

  const bitOf = (color: number | Color) => (typeof color === 'number' ? colors.bits[color % colors.bits.length] : colors[color])

  const kit: Kit = {
    title: (text, size = 60, align = 'left', color = 'ink') =>
      words(text, { font: 'heading', face: style.heading, size: Math.round(size * style.wide), align }, color),
    say: (text) => {
      const block = words(text, { font: 'heading', face: style.heading, size: Math.round(52 * style.wide), line: 1.22 }, 'ink')
      return { ...block, at: (left, top) => block.at(left, top).map((thing) => ({ ...thing, arrives: 'light' as const })) }
    },
    text: (text, size = 22, align = 'left', color = 'quiet') => words(text, { font: 'body', face: style.body, size, align }, color),
    lines: (text, size = 17) => words(text, { font: 'body', face: style.body, size, line: 1.9, align: 'left' }, 'ink'),
    hand: (text, size = 28, align = 'left', color = 'main') => ({ ...words(text, { font: 'body', face: HAND, size, line: 1.2, align }, color), gap: 10 }),
    folds: (text, size, width, chips) =>
      words(text, { font: 'body', face: style.body, size, room: width, folds: { ...(chips && { chips: chips.map((n) => bitOf(n)) }) } }, 'ink'),
    wobbly: (label, kind, color, width, height) => {
      const fill = bitOf(color)
      return shape(width, height, { ready: `wobbly${kind}`, use: 'button', color: fill, fill, words: other[label] ?? label })
    },
    button: (label, outline, color = 'main') =>
      shape(186, 62, {
        ready: style.button,
        use: 'button',
        color: outline ? colors.ink : colors[color],
        fill: outline ? null : colors[color],
        words: other[label] ?? label,
      }),
    box: (left, top, width, height, color) => {
      const fill = color === undefined ? colors.card : bitOf(color)
      const ready = style.button === 'rectangle' ? 'rectangle' : 'rounded'
      return shape(width, height, { ready, use: 'box', color: fill, fill }).at(left, top)[0]
    },
    dot: (size) => shape(size, size, { ready: 'circle', use: 'icon', color: colors.main, fill: colors.main }),
    bit: (ready, left, top, size, color) => {
      const [width, height] = typeof size === 'number' ? [size, size] : size
      const fill = bitOf(color)
      return shape(width, height, { ready, use: 'icon', color: fill, fill }).at(left, top)[0]
    },
    on: (color) => easiest(colors, bitOf(color)),
    orbit: (thing, around) => {
      const { left, top, width, height } = placeOf(thing)
      return { ...thing, route: circleAround(around, [left + width / 2, top + height / 2]) }
    },
    lean: (things, degrees) => {
      const middleOf = (thing: Thing) => {
        const { left, top, width, height } = placeOf(thing)
        return [left + width / 2, top + height / 2]
      }
      const [x, y] = middleOf(things[0])
      const a = (degrees * Math.PI) / 180
      return things.map((thing) => {
        const [dx, dy] = [middleOf(thing)[0] - x, middleOf(thing)[1] - y]
        const [to, down] = [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]
        return spin({ ...thing, x: thing.x + to - dx, y: thing.y + down - dy }, degrees)
      })
    },
    nth,
    row: (...blocks) => ({
      width: blocks.reduce((sum, b) => sum + b.width, 16 * (blocks.length - 1)),
      height: Math.max(...blocks.map((b) => b.height)),
      gap: 24,
      at: (left, top) => {
        let next = left
        return blocks.flatMap((block) => {
          const things = block.at(next, top)
          next += block.width + 16
          return things
        })
      },
    }),
    stack: (blocks, left, from, align = 'left') => {
      const tall = blocks.reduce((sum, b, i) => sum + b.height + (i < blocks.length - 1 ? b.gap : 0), 0)
      let top = 'top' in from ? from.top : from.middle - tall / 2
      return blocks.flatMap((block) => {
        const things = block.at(align === 'center' ? left - block.width / 2 : left, top)
        top += block.height + block.gap
        return things
      })
    },
  }
  return LAYOUTS[name].make(kit)
}

/** Puts a template on a slide, instead of what was on it. Without a look, it gets the template's own. */
export function fillSlide(site: Site, id: string, name: LayoutName, wanted: Look | null, measure: Measure): Site {
  const look = wanted ?? LAYOUTS[name].look
  const height = LAYOUTS[name].height ?? Math.max(SLIDE_HEIGHT, site.slides.find((s) => s.id === id)?.height ?? 0)
  const changed = changeSlide(site, id, { design: { ...look, art: LAYOUTS[name].art }, height })
  const others = changed.things.filter((t) => t.slide !== id)
  return { ...changed, things: [...others, ...makeLayout(name, look, id, measure)] }
}

/**
 * Gives a slide other colors, letters or another background. What came from its template goes along,
 * also after you changed or moved it; a color or font you chose yourself stays, and so do your drawings.
 */
export function redesign(site: Site, id: string, design: Design, measure: Measure): Site {
  const old = site.slides.find((s) => s.id === id)?.design
  const changed = changeSlide(site, id, { design })
  if (!old || (old.palette === design.palette && old.style === design.style)) return changed

  const [before, after] = [paletteOf(old), paletteOf(design)]
  const [was, now] = [styleOf(old), styleOf(design)]
  const recolored = (color: string, from: Palette, to: Palette) => {
    const part = (['paper', 'ink', 'quiet', 'main', 'card'] as const).find((c) => from[c] === color)
    if (part) return to[part]
    const bit = from.bits.indexOf(color)
    return bit < 0 ? color : to.bits[bit % to.bits.length]
  }

  const renew = (thing: Thing): Thing => {
    const { content } = thing
    if (content?.type === 'text') {
      const chips = content.folds?.chips?.map((chip) => recolored(chip, before, after))
      const color = recolored(content.color, forWords(before), forWords(after))
      const words = { ...content, color, ...(chips && { folds: { chips } }) }
      const [from, to] = content.font === 'heading' ? [was.heading, now.heading] : [was.body, now.body]
      if (from === to || content.face !== from) return { ...thing, content: words }
      const wide = content.font === 'heading' ? now.wide / was.wide : 1
      const next = { ...words, face: to, ...(words.size && { size: Math.round(words.size * wide) }) }
      return refit(thing, { ...next, ...measure(next) })
    }
    if (content || !readyOf(thing)) return thing
    const next = {
      ...thing,
      fill: thing.fill && recolored(thing.fill, before, after),
      strokes: thing.strokes.map((s) => ({ ...s, color: recolored(s.color, before, after) })),
    }
    const [from, to] = [was.button, now.button]
    if (thing.solid) return next
    if (kindOf(thing) === 'button' && readyOf(thing) === from) return reshape(next, to)
    // Boxes have straight or round corners, never the ends of a pill.
    const corner = (ready: typeof from) => (ready === 'rectangle' ? 'rectangle' : 'rounded')
    if (kindOf(thing) === 'box' && readyOf(thing) === corner(from)) return reshape(next, corner(to))
    return next
  }
  const here = changed.things.filter((t) => t.slide === id)
  const next = new Map(keepReadable(here, keepApart(here, here.map(renew)), before, after).map((t) => [t.id, t]))
  return { ...changed, things: changed.things.map((t) => next.get(t.id) ?? t) }
}

/** In other colors, a card can be as dark as what lies on it. Then that gets the color that is easiest to see there. */
function keepReadable(before: Thing[], after: Thing[], from: Palette, to: Palette): Thing[] {
  const own = [from.ink, from.paper, from.card]
  return after.map((thing, i) => {
    const was = before[i]
    const isShape = !was.content && kindOf(was) === 'icon' && readyOf(was) !== undefined
    const color = was.content?.type === 'text' ? was.content.color : isShape ? was.fill : null
    if (!color || !own.includes(color)) return thing
    const { left, top, width, height } = placeOf(was)
    const [x, y] = [left + width / 2, top + height / 2]
    const card = before.findLastIndex((other, n) => {
      const box = placeOf(other)
      return n < i && kindOf(other) === 'box' && x > box.left && x < box.left + box.width && y > box.top && y < box.top + box.height
    })
    const under = after[card]?.fill
    if (!under) return thing
    const best = to[easiest(to, under)]
    if (thing.content?.type === 'text') return contrast(thing.content.color, under) < 4 ? { ...thing, content: { ...thing.content, color: best } } : thing
    if (!thing.fill || contrast(thing.fill, under) > 1.5) return thing
    return { ...thing, fill: best, strokes: thing.strokes.map((s) => ({ ...s, color: best })) }
  })
}

const MOST_OF_SLIDE = 480 // px; something this tall is beside or behind everything, and stays

type Row = { top: number; bottom: number; grown: number; down: number }

/**
 * Other letters can be taller. Words and buttons beside each other are one row, and the space between rows stays
 * the same, so columns stay in line and choosing the old letters again puts everything back.
 * The slide grows from its middle. Cards, pictures and drawings move along with the rows they are at.
 */
function keepApart(before: Thing[], after: Thing[]): Thing[] {
  const inRow = ({ content }: Thing, i: number) => content?.type === 'text' || kindOf(before[i]) === 'button'
  const parts = before
    .map((thing, i) => {
      const { left, top, width, height } = placeOf(thing)
      const grown = placeOf(after[i]).height - height
      return { i, left, right: left + width, top, bottom: top + height, grown, down: 0 }
    })
    .filter(({ i }) => inRow(before[i], i))
    .sort((a, b) => a.top - b.top)
  if (parts.every((p) => p.grown === 0)) return after

  const rows: (Row & { parts: typeof parts })[] = []
  for (const part of parts) {
    const row = rows.at(-1)
    if (!row || part.top > row.bottom - 1) {
      rows.push({ ...part, down: 0, parts: [part] })
      continue
    }
    // Something tall can have several things beside it, below each other. Those keep apart too.
    const above = row.parts.filter((p) => p.bottom - 1 < part.top && p.left < part.right && part.left < p.right)
    part.down = above.length ? Math.max(...above.map((p) => p.down + p.grown)) : 0
    row.parts.push(part)
    row.bottom = Math.max(row.bottom, part.bottom)
  }
  let down = 0
  for (const row of rows) {
    row.down = down
    row.grown = Math.max(...row.parts.map((p) => p.bottom + p.down + p.grown)) - row.bottom
    down += row.grown
  }

  const moved = [...after]
  const move = (i: number, by: number) => {
    const shift = placeOf(before[i]).top + by - placeOf(after[i]).top
    if (Math.abs(shift) > 0.01) moved[i] = { ...after[i], y: after[i].y + shift }
  }
  for (const row of rows) for (const part of row.parts) move(part.i, row.down + part.down - down / 2)

  // How far the middle of each row moved. In between, it is something in between.
  const middles = rows.map((row) => ({ at: (row.top + row.bottom) / 2, by: row.down + row.grown / 2 - down / 2 }))
  /** The smallest card with words on it that this lies on. */
  const cardUnder = (i: number) => {
    const own = placeOf(before[i])
    const holds = before.flatMap((thing, card) => {
      const box = placeOf(thing)
      const around = box.left <= own.left && box.top <= own.top && box.left + box.width >= own.left + own.width && box.top + box.height >= own.top + own.height
      return card !== i && around && kindOf(thing) === 'box' && box.height <= MOST_OF_SLIDE ? [{ card, size: box.width * box.height }] : []
    })
    return holds.sort((a, b) => a.size - b.size)[0]?.card
  }
  // What goes round stays where it is, and so does the picture that it goes round on.
  const rounds = before.filter((t) => t.route).map(placeOf)
  const isRound = ({ left, top, width, height }: ReturnType<typeof placeOf>) =>
    rounds.some((r) => r.left >= left && r.top >= top && r.left + r.width <= left + width && r.top + r.height <= top + height)
  const settle = (i: number) => {
    const own = placeOf(before[i])
    const { left, top, width, height } = own
    if (inRow(before[i], i) || height > MOST_OF_SLIDE || isRound(own)) return
    const at = top + height / 2
    const inside = parts.filter((p) => {
      const middle = (p.top + p.bottom) / 2
      return p.left >= left && p.right <= left + width && middle > top && middle < top + height
    })
    if (inside.length > 0) {
      const places = inside.map((p) => placeOf(moved[p.i]))
      const middle = (Math.min(...places.map((b) => b.top)) + Math.max(...places.map((b) => b.top + b.height))) / 2
      return move(i, middle - (Math.min(...inside.map((p) => p.top)) + Math.max(...inside.map((p) => p.bottom))) / 2)
    }
    // A picture on a card moves along with the card.
    const card = cardUnder(i)
    if (card !== undefined) return move(i, placeOf(moved[card]).top - placeOf(before[card]).top)
    const next = middles.findIndex((m) => m.at > at)
    if (next === 0) return move(i, middles[0].by)
    if (next < 0) return move(i, middles.at(-1)!.by)
    const [a, b] = [middles[next - 1], middles[next]]
    move(i, a.by + ((b.by - a.by) * (at - a.at)) / (b.at - a.at))
  }
  // Cards first, because what lies on them follows.
  const isCard = (i: number) => kindOf(before[i]) === 'box'
  const all = before.map((_, i) => i)
  for (const i of [...all.filter(isCard), ...all.filter((n) => !isCard(n))]) settle(i)
  return moved
}

/** Gives every slide with a template the same colors or letters, so that the whole website matches. */
export function restyleSite(site: Site, change: Partial<Look>, measure: Measure): Site {
  return site.slides.reduce(
    (all, { id, design }) => (design ? redesign(all, id, { ...design, ...change }, measure) : all),
    site,
  )
}
