import { paletteOf, styleOf, type AnyPalette, type ArtName, type Design, type Look, type Palette } from './designs'
import { fontReady, type WordStyle } from './fonts'
import { createShape, reshape, readyOf } from './readyShapes'
import { changeSlide, SLIDE_HEIGHT, type Site } from './site'
import { withSolid } from './solids'
import { createContent, kindOf, refit, type Thing } from './things'

type Size = { width: number; height: number }
export type Measure = (words: WordStyle & { text: string }) => Size
type Color = 'paper' | 'ink' | 'quiet' | 'main' | 'card'

/** Something with a known size that still needs a place. */
type Block = Size & { gap: number; at: (left: number, top: number) => Thing[] }
type Align = 'left' | 'center'

type Kit = {
  title: (text: string, size?: number, align?: Align, color?: Color) => Block
  text: (text: string, size?: number, align?: Align) => Block
  button: (words: string, outline?: boolean) => Block
  box: (left: number, top: number, width: number, height: number) => Thing
  dot: (size: number) => Block
  row: (...blocks: Block[]) => Block
  /** Puts blocks below each other. `left` is their left side or, for the center, their middle. */
  stack: (blocks: Block[], left: number, from: { top: number } | { middle: number }, align?: Align) => Thing[]
}

export type LayoutName = 'opening' | 'welcome' | 'cards' | 'steps' | 'numbers' | 'quote' | 'prices' | 'contact'
type Layout = { name: string; art: ArtName; look: Look; make: (kit: Kit) => Thing[] }

const LEFT = 72
const MIDDLE = 512
const CARD = 280
const CARDS = [LEFT, LEFT + 300, LEFT + 600]

/** Whole slides to start from. Everything on them can be moved, changed and taken away, as if you made it yourself. */
export const LAYOUTS: Record<LayoutName, Layout> = {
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
}
export const LAYOUT_NAMES = Object.keys(LAYOUTS) as LayoutName[]

/** The colors for words. A bright main color can be fine for a button and still too light to read. */
const forWords = (palette: Palette) => ({ ...palette, main: palette.mainWords ?? palette.main })

/** The letters of a style have to be there before anything can be measured. */
export async function styleReady(look: Look) {
  const { heading, body } = styleOf(look)
  await Promise.all([
    fontReady({ font: 'heading', face: heading, text: '' }),
    fontReady({ font: 'body', face: body, text: '' }),
  ])
}

/** The things of a template, on a slide. */
export function makeLayout(name: LayoutName, look: Look, slide: string, measure: Measure): Thing[] {
  const colors = paletteOf(look)
  const style = styleOf(look)

  const words = (text: string, how: WordStyle, color: Color): Block => {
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

  const kit: Kit = {
    title: (text, size = 60, align = 'left', color = 'ink') =>
      words(text, { font: 'heading', face: style.heading, size: Math.round(size * style.wide), align }, color),
    text: (text, size = 22, align = 'left') => words(text, { font: 'body', face: style.body, size, align }, 'quiet'),
    button: (label, outline) =>
      shape(186, 62, {
        ready: style.button,
        use: 'button',
        color: outline ? colors.ink : colors.main,
        fill: outline ? null : colors.main,
        words: label,
      }),
    box: (left, top, width, height) => {
      const ready = style.button === 'rectangle' ? 'rectangle' : 'rounded'
      return shape(width, height, { ready, use: 'box', color: colors.card, fill: colors.card }).at(left, top)[0]
    },
    dot: (size) => shape(size, size, { ready: 'circle', use: 'icon', color: colors.main, fill: colors.main }),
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
  const height = Math.max(SLIDE_HEIGHT, site.slides.find((s) => s.id === id)?.height ?? 0)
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
    return part ? to[part] : color
  }

  const renew = (thing: Thing): Thing => {
    const { content } = thing
    if (content?.type === 'text') {
      const words = { ...content, color: recolored(content.color, forWords(before), forWords(after)) }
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
    const { topping } = thing.solid ?? {}
    if (topping) {
      const [icing, colors] = [topping.icing && recolored(topping.icing, before, after), topping.colors?.map((c) => recolored(c, before, after))]
      return withSolid(next, { topping: { ...topping, icing, colors } })
    }
    if (thing.solid) return next
    if (kindOf(thing) === 'button' && readyOf(thing) === from) return reshape(next, to)
    // Boxes have straight or round corners, never the ends of a pill.
    const corner = (ready: typeof from) => (ready === 'rectangle' ? 'rectangle' : 'rounded')
    if (kindOf(thing) === 'box' && readyOf(thing) === corner(from)) return reshape(next, corner(to))
    return next
  }
  return { ...changed, things: changed.things.map((t) => (t.slide === id ? renew(t) : t)) }
}

/** Gives every slide with a template the same colors, so that the whole website matches. */
export function recolorSite(site: Site, palette: AnyPalette, measure: Measure): Site {
  return site.slides.reduce(
    (all, { id, design }) => (design ? redesign(all, id, { ...design, palette }, measure) : all),
    site,
  )
}
