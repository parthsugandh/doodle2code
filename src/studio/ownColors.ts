import { contrast, mix, parseHex } from '../draw/color'
import type { Palette } from './designs'

/** One to three colors that you chose yourself. Everything else a slide needs is made from them. */
export type Own = { main: string; second?: string; paper?: string }

const WHITE = '#ffffff'
const BLACK = '#000000'

/**
 * Written down as "#main", "#main #paper" or "#main #second #paper": a name like any other, that
 * an older version of the app does not know and shows as its first palette.
 */
export function nameOf({ main, second, paper }: Own): `#${string}` {
  return [main, second, paper].filter(Boolean).join(' ') as `#${string}`
}

export function readOwn(name: string): Own | null {
  const colors = name.split(' ').map((part) => (part.startsWith('#') ? parseHex(part) : null))
  if (colors.length > 3 || !colors.every((color) => color !== null)) return null
  const [main, ...others] = colors
  if (others.length === 2) return { main, second: others[0], paper: others[1] }
  return others.length === 1 ? { main, paper: others[0] } : { main }
}

export type Three = Required<Own>

/** Three colors to begin with, from any palette, and how many of them are in use. */
export function threeOf(name: string, { main, paper, bits }: Palette): { colors: Three; count: 1 | 2 | 3 } {
  const own = readOwn(name)
  const second = own?.second ?? bits.find((bit) => bit !== main && bit !== paper) ?? main
  return { colors: { main, second, paper }, count: own && !own.second ? (own.paper ? 2 : 1) : 3 }
}

/** The colors of a whole slide. Yours stay exactly as you chose them; the words are made easy to read on them. */
export function makePalette({ main, second, paper = WHITE }: Own): Palette {
  const strongest = contrast(BLACK, paper) >= contrast(WHITE, paper) ? BLACK : WHITE
  const ink = first([0.14, 0.07].map((some) => mix(strongest, main, some)), (c) => contrast(c, paper) >= 7) ?? strongest

  // Boxes get a tint of the second color, as strong as the words on them allow.
  const tints = second ? [0.34, 0.26, 0.18, 0.12] : [0.08, 0.14, 0.2]
  const calm = mix(paper, strongest === BLACK ? WHITE : BLACK, 0.4) // away from the words
  const card =
    first(
      [...tints.map((some) => mix(paper, second ?? main, some)), calm, mix(paper, strongest, 0.06)],
      (c) => contrast(c, paper) >= 1.04 && contrast(ink, c) >= Math.min(7, contrast(ink, paper)),
    ) ?? calm

  const reads = (c: string) => contrast(c, paper) >= 4.5 && contrast(c, card) >= 4.5
  const quiet = first([0.36, 0.28, 0.2, 0.12, 0.05].map((some) => mix(ink, paper, some)), reads) ?? strongest
  const mainWords = first([0, 0.2, 0.4, 0.6, 0.8].map((some) => mix(main, ink, some)), (c) => contrast(c, paper) >= 3) ?? ink

  const bits = second
    ? [main, second, mix(second, paper, 0.6), mix(main, paper, 0.6), second]
    : [main, mix(main, paper, 0.45), mix(main, paper, 0.75), mix(main, ink, 0.45), mix(main, paper, 0.6)]

  const taken = [paper]
  const apart = (color: string) => {
    const own = unlike(color, taken)
    taken.push(own)
    return own
  }
  return {
    name: 'Your colors',
    paper,
    main: apart(main),
    ink: apart(ink),
    quiet: apart(quiet),
    card: apart(card),
    mainWords: mainWords === main ? undefined : unlike(mainWords, taken),
    bits,
  }
}

const first = (colors: string[], fits: (color: string) => boolean) => colors.find(fits)

/** The same color to the eye, but never exactly one of these. */
function unlike(color: string, others: string[]): string {
  let next = color
  for (let step = 1; others.includes(next); step++) {
    const blue = parseInt(color.slice(5), 16)
    next = color.slice(0, 5) + (blue < 128 ? blue + step : blue - step).toString(16).padStart(2, '0')
  }
  return next
}
