import type { Folds } from './folds'
import type { CSSProperties } from 'react'
import '@fontsource-variable/bodoni-moda'
import '@fontsource-variable/bodoni-moda/wght-italic.css'
import '@fontsource-variable/cabin'
import '@fontsource-variable/cabin/wght-italic.css'
import '@fontsource-variable/caveat'
import '@fontsource-variable/eb-garamond'
import '@fontsource-variable/eb-garamond/wght-italic.css'
import '@fontsource-variable/fredoka'
import '@fontsource-variable/hanken-grotesk/wght-italic.css'
import '@fontsource-variable/inter'
import '@fontsource-variable/inter/wght-italic.css'
import '@fontsource-variable/jost'
import '@fontsource-variable/jost/wght-italic.css'
import '@fontsource-variable/libre-baskerville'
import '@fontsource-variable/libre-baskerville/wght-italic.css'
import '@fontsource-variable/lora'
import '@fontsource-variable/lora/wght-italic.css'
import '@fontsource-variable/nunito-sans'
import '@fontsource-variable/nunito-sans/wght-italic.css'
import '@fontsource-variable/playfair-display'
import '@fontsource-variable/playfair-display/wght-italic.css'
import '@fontsource-variable/rokkitt'
import '@fontsource-variable/rokkitt/wght-italic.css'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/syne'
import '@fontsource/anton'
import '@fontsource/great-vibes'
import '@fontsource/pacifico'
import '@fontsource/patrick-hand'
import '@fontsource/permanent-marker'
import '@fontsource/poppins/400-italic.css'
import '@fontsource/poppins/400.css'
import '@fontsource/poppins/600-italic.css'
import '@fontsource/poppins/600.css'
import '@fontsource/space-mono/400-italic.css'
import '@fontsource/space-mono/400.css'
import '@fontsource/space-mono/700-italic.css'
import '@fontsource/space-mono/700.css'
import '@fontsource/special-elite'

type Font = {
  name: string
  family: string
  heading: number // how bold
  body: number
  tall?: boolean // its letters need more room between the lines
}

/** They come with the app, so nothing is asked of another company, and a font only loads once it is seen. */
export const FONTS = {
  marcellus: { name: 'Marcellus', family: 'Marcellus, Georgia, serif', heading: 400, body: 400 },
  playfair: { name: 'Playfair', family: "'Playfair Display Variable', Georgia, serif", heading: 600, body: 400 },
  bodoni: { name: 'Bodoni', family: "'Bodoni Moda Variable', Didot, serif", heading: 500, body: 400 },
  baskerville: { name: 'Baskerville', family: "'Libre Baskerville Variable', Baskerville, serif", heading: 500, body: 400 },
  garamond: { name: 'Garamond', family: "'EB Garamond Variable', Georgia, serif", heading: 500, body: 400 },
  lora: { name: 'Lora', family: "'Lora Variable', Georgia, serif", heading: 600, body: 400 },
  hanken: { name: 'Hanken', family: "'Hanken Grotesk Variable', system-ui, sans-serif", heading: 700, body: 400 },
  inter: { name: 'Inter', family: "'Inter Variable', system-ui, sans-serif", heading: 700, body: 400 },
  nunito: { name: 'Nunito', family: "'Nunito Sans Variable', system-ui, sans-serif", heading: 700, body: 400 },
  jost: { name: 'Jost', family: "'Jost Variable', Futura, sans-serif", heading: 600, body: 400 },
  cabin: { name: 'Cabin', family: "'Cabin Variable', system-ui, sans-serif", heading: 600, body: 400 },
  poppins: { name: 'Poppins', family: 'Poppins, system-ui, sans-serif', heading: 600, body: 400 },
  space: { name: 'Space', family: "'Space Grotesk Variable', system-ui, sans-serif", heading: 600, body: 400 },
  syne: { name: 'Syne', family: "'Syne Variable', system-ui, sans-serif", heading: 800, body: 500 },
  anton: { name: 'Anton', family: 'Anton, Impact, sans-serif', heading: 400, body: 400 },
  rokkitt: { name: 'Rokkitt', family: "'Rokkitt Variable', Rockwell, serif", heading: 700, body: 400 },
  fredoka: { name: 'Fredoka', family: "'Fredoka Variable', system-ui, sans-serif", heading: 600, body: 400 },
  patrick: { name: 'Patrick', family: "'Patrick Hand', cursive", heading: 400, body: 400 },
  caveat: { name: 'Caveat', family: "'Caveat Variable', cursive", heading: 600, body: 600 },
  marker: { name: 'Marker', family: "'Permanent Marker', cursive", heading: 400, body: 400 },
  pacifico: { name: 'Pacifico', family: 'Pacifico, cursive', heading: 400, body: 400, tall: true },
  vibes: { name: 'Great Vibes', family: "'Great Vibes', cursive", heading: 400, body: 400, tall: true },
  typewriter: { name: 'Typewriter', family: "'Special Elite', monospace", heading: 400, body: 400 },
  mono: { name: 'Mono', family: "'Space Mono', monospace", heading: 700, body: 400 },
} satisfies Record<string, Font>
type AppFont = keyof typeof FONTS
export type FontName = AppFont | `own:${string}` // one you added, by its name

/** The name of a font you added, or undefined for one of the app. */
export const ownName = (face: FontName) => (face.startsWith('own:') ? face.slice(4) : undefined)

/** A name that is safe in CSS, whatever the font is called. */
export const cssNameOf = (family: string) =>
  `own-${[...family].map((c) => (/[a-z0-9]/i.test(c) ? c : `_${c.codePointAt(0)!.toString(36)}_`)).join('')}`

/** How words look. Anything you did not choose is left out, and follows from the font. */
export type WordStyle = {
  font: 'heading' | 'body'
  face?: FontName
  size?: number // in page units
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strike?: boolean
  align?: 'left' | 'center' | 'right'
  line?: number // from one line to the next, as in the PDF it came from; 1 is the size of the letters
  room?: number // how wide it was there, in page units
  folds?: Folds // questions that open and close
}

const REGULAR = 400
const BOLD = 700
const SIZES = { heading: 64, body: 22 } // the same as in studio.css
export const SMALLEST_WORDS = 8
export const BIGGEST_WORDS = 300
const STEPS = [8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80, 96, 112, 128, 160, 200, 250, 300]

/** Until you pick a font, a heading and a text each have their own. */
export function faceOfWords({ font, face }: WordStyle): FontName {
  if (face && (face in FONTS || ownName(face))) return face
  return usualFace(font)
}

const usualFace = (font: WordStyle['font']): AppFont => (font === 'heading' ? 'marcellus' : 'hanken')

function fontOf(words: WordStyle): Font {
  const face = faceOfWords(words)
  const own = ownName(face)
  if (own === undefined) return FONTS[face as AppFont]
  // If it is ever removed, the words look the way they would without it.
  return { name: own, family: `${cssNameOf(own)}, ${FONTS[usualFace(words.font)].family}`, heading: 400, body: 400 }
}

/** Many headings are bold from the start, so the button has to show that too. */
export function isBold(words: WordStyle): boolean {
  return words.bold ?? fontOf(words)[words.font] > 500
}

export function sizeOfWords({ font, size }: WordStyle): number {
  return size ?? SIZES[font]
}

/** How wide words get before they go on on a new line. Bigger words get more room, up to nearly the whole page. */
export function widestWords(words: WordStyle): number {
  if (words.room) return words.room
  return Math.min(960, Math.max(760, (760 * sizeOfWords(words)) / SIZES[words.font]))
}

/** The next size up or down in a list that grows with the size, as in other apps. */
export function nextSize(size: number, up: boolean): number {
  return (up ? STEPS.find((s) => s > size) : STEPS.findLast((s) => s < size)) ?? size
}

export function fontStyle(words: WordStyle): CSSProperties {
  const font = fontOf(words)
  const lines = [words.underline && 'underline', words.strike && 'line-through'].filter(Boolean).join(' ')
  const weight = words.bold === undefined ? font[words.font] : words.bold ? Math.max(BOLD, font.heading) : REGULAR
  return {
    fontFamily: font.family,
    fontWeight: weight,
    ...(words.italic && { fontStyle: 'italic' }),
    ...(words.size && { fontSize: `${words.size}px` }),
    ...(words.align && { textAlign: words.align }),
    ...(lines && { textDecorationLine: lines }),
    ...(font.tall && words.font === 'heading' && { lineHeight: 1.4 }),
    ...(words.line && { lineHeight: words.line }),
  }
}

type Written = WordStyle & { text: string }

const askedFor = (words: WordStyle) => {
  const { fontFamily, fontWeight, fontStyle: slant = 'normal' } = fontStyle(words)
  return `${slant} ${fontWeight} 20px ${fontFamily}`
}

/** Waits until the letters are there, because only then can they be measured. */
export async function fontReady(words: Written) {
  // Offline, it goes on with the font that the browser shows instead.
  await document.fonts.load(askedFor(words), words.text || 'a').catch(() => {})
}

/** All the words that you added yourself, for their fonts. */
export const fontsOf = (things: { content?: { type: 'picture' } | ({ type: 'text' } & Written) }[]): Written[] =>
  things.flatMap(({ content }) => (content?.type === 'text' ? [content] : []))
export const fontsReady = (all: Written[]) => Promise.all(all.map(fontReady))
export const haveFonts = (all: Written[]) => all.every((words) => document.fonts.check(askedFor(words), words.text || 'a'))
