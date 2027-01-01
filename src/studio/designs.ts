import { COLOR } from '../mosaic/shapes'
import { ownName, type FontName } from './fonts'
import { widthOfOwn } from './ownFonts'
import { makePalette, readOwn } from './ownColors'
import type { ReadyShape } from './readyShapes'

/** The colors of a slide. No two of its first five may be the same: that is how they are found again. */
export type Palette = {
  name: string
  paper: string
  ink: string // headings
  quiet: string // texts
  main: string // buttons
  mainWords?: string // words in the main color, when that color itself is hard to read here
  card: string // boxes behind words
  bits: string[] // the mosaic
}

export const PALETTES = {
  blue: {
    name: 'White and blue',
    paper: '#ffffff',
    ink: '#101418',
    quiet: '#55606d',
    main: COLOR.blue,
    card: '#edf1ff',
    bits: [COLOR.blue, COLOR.sun, COLOR.rose, COLOR.sky, COLOR.mint],
  },
  mosaic: {
    name: 'Mosaic',
    paper: '#f0f0ee',
    ink: '#101010',
    quiet: '#55554f',
    main: COLOR.blue,
    card: '#ffffff',
    bits: [COLOR.blue, COLOR.sun, COLOR.rose, COLOR.mint, COLOR.sky, '#121212'],
  },
  ink: {
    name: 'Ink',
    paper: '#101010',
    ink: '#ffffff',
    quiet: '#bdbdb8',
    main: COLOR.sun,
    card: '#232322',
    bits: [COLOR.sun, COLOR.rose, COLOR.sky, COLOR.mint, '#4d68ff'],
  },
  stone: {
    name: 'Stone',
    paper: '#e9e9e6',
    ink: '#161616',
    quiet: '#55554f',
    main: '#2b2b29',
    card: '#f8f8f6',
    bits: ['#2b2b29', '#b9b9b2', '#ffffff', '#8b8b83', COLOR.sun],
  },
  mint: {
    name: 'Mint',
    paper: '#def3e8',
    ink: '#0b3224',
    quiet: '#3f6354',
    main: '#0c6e4d',
    card: '#f6fdf9',
    bits: ['#0c6e4d', COLOR.mint, '#ffffff', COLOR.sun, '#0b3224'],
  },
  rose: {
    name: 'Rose',
    paper: '#ffe3eb',
    ink: '#3d0f23',
    quiet: '#76435a',
    main: '#b81f56',
    card: '#fff7f9',
    bits: ['#b81f56', COLOR.rose, '#ffffff', COLOR.sun, '#3d0f23'],
  },
  sun: {
    name: 'Sun',
    paper: COLOR.sun,
    ink: '#131313',
    quiet: '#4d3b0c',
    main: '#1b1b1a',
    card: '#ffe6ab',
    bits: ['#1b1b1a', '#ffffff', COLOR.blue, '#ffe6ab', COLOR.rose],
  },
  cobalt: {
    name: 'Bright blue',
    paper: COLOR.blue,
    ink: '#ffffff',
    quiet: '#dbe1ff',
    main: COLOR.sun,
    card: '#0b23b8',
    bits: [COLOR.sun, COLOR.rose, '#ffffff', COLOR.sky, '#0b23b8'],
  },
  sky: {
    name: 'Sky',
    paper: COLOR.sky,
    ink: '#101010',
    quiet: '#2c3350',
    main: COLOR.blue,
    card: '#ffffff',
    bits: [COLOR.blue, COLOR.sun, '#ffffff', COLOR.rose, '#121212'],
  },
  night: {
    name: 'Night',
    paper: '#11142b',
    ink: '#fdfdff',
    quiet: '#b6bcd8',
    main: COLOR.sun,
    card: '#1f2449',
    bits: [COLOR.sun, '#4a5cff', COLOR.rose, COLOR.sky, '#1f2449'],
  },
} satisfies Record<string, Palette>
export type PaletteName = keyof typeof PALETTES

type Style = {
  name: string
  heading: FontName
  body: FontName
  wide: number // how big its headings are, because some letters take more room than others
  button: ReadyShape
}
export const STYLES = {
  modern: { name: 'Modern', heading: 'hanken', body: 'hanken', wide: 1, button: 'rounded' },
  classic: { name: 'Classic', heading: 'playfair', body: 'lora', wide: 0.98, button: 'rectangle' },
  bold: { name: 'Bold', heading: 'syne', body: 'inter', wide: 0.66, button: 'rectangle' },
  friendly: { name: 'Friendly', heading: 'fredoka', body: 'nunito', wide: 1, button: 'pill' },
  clean: { name: 'Clean', heading: 'inter', body: 'inter', wide: 0.9, button: 'rounded' },
  round: { name: 'Round', heading: 'poppins', body: 'poppins', wide: 0.88, button: 'pill' },
  elegant: { name: 'Elegant', heading: 'marcellus', body: 'hanken', wide: 0.98, button: 'rectangle' },
  fashion: { name: 'Fashion', heading: 'bodoni', body: 'jost', wide: 0.95, button: 'rectangle' },
  book: { name: 'Book', heading: 'garamond', body: 'garamond', wide: 1.08, button: 'rounded' },
  heritage: { name: 'Heritage', heading: 'baskerville', body: 'lora', wide: 0.86, button: 'rectangle' },
  tech: { name: 'Tech', heading: 'space', body: 'inter', wide: 0.92, button: 'rounded' },
  retro: { name: 'Retro', heading: 'jost', body: 'jost', wide: 0.88, button: 'pill' },
  poster: { name: 'Poster', heading: 'anton', body: 'inter', wide: 1.08, button: 'rectangle' },
  sturdy: { name: 'Sturdy', heading: 'rokkitt', body: 'cabin', wide: 1.02, button: 'rounded' },
  handmade: { name: 'Handmade', heading: 'caveat', body: 'nunito', wide: 1.2, button: 'pill' },
  story: { name: 'Story', heading: 'lora', body: 'lora', wide: 0.94, button: 'rounded' },
  soft: { name: 'Soft', heading: 'nunito', body: 'nunito', wide: 0.95, button: 'pill' },
  natural: { name: 'Natural', heading: 'cabin', body: 'cabin', wide: 1, button: 'rounded' },
  notebook: { name: 'Notebook', heading: 'patrick', body: 'patrick', wide: 1.18, button: 'rounded' },
  marker: { name: 'Marker', heading: 'marker', body: 'patrick', wide: 0.86, button: 'rounded' },
  surf: { name: 'Surf', heading: 'pacifico', body: 'nunito', wide: 0.95, button: 'pill' },
  script: { name: 'Script', heading: 'vibes', body: 'garamond', wide: 1.1, button: 'pill' },
  code: { name: 'Code', heading: 'mono', body: 'inter', wide: 0.75, button: 'rectangle' },
  typed: { name: 'Typed', heading: 'typewriter', body: 'cabin', wide: 0.87, button: 'rectangle' },
} satisfies Record<string, Style>
type AppStyle = keyof typeof STYLES
export type StyleName = AppStyle | `own:${string}` // your own font, by its name

export const ARTS = {
  plain: 'Plain',
  wall: 'Big mosaic',
  side: 'Mosaic at the side',
  strip: 'Mosaic at the bottom',
  corners: 'Corners',
  flower: 'Flower',
  sunrise: 'Sunrise',
  dots: 'Dots',
  grid: 'Fine dots',
  tiles: 'Quiet mosaic',
  gather: 'Flying mosaic',
  frame: 'Mosaic frame',
  scribble: 'Scribble',
  arc: 'Ticks',
  pixels: 'Pixels',
}
export type ArtName = keyof typeof ARTS
/** These start with the color of the slide before, so they have to be there from the start. */
export const startsCovered = (art: string) => art === 'scribble' || art === 'pixels'

/** Ready-made, or one, two or three colors of your own as `ownColors` writes them down. */
export type AnyPalette = PaletteName | `#${string}`
export type Look = { palette: AnyPalette; style: StyleName }
/** How a slide you made yourself looks behind everything on it. */
export type Design = Look & { art: ArtName }

/** Work saved by a newer version may have names that this one does not know. */
export function paletteOf({ palette }: Pick<Look, 'palette'>): Palette {
  if (palette in PALETTES) return PALETTES[palette as PaletteName]
  const known = made.get(palette)
  if (known) return known
  const own = readOwn(palette)
  const next = own ? makePalette(own) : PALETTES.blue
  if (made.size > 200) made.clear() // dragging over the color wheel makes a new one all the time
  made.set(palette, next)
  return next
}
const made = new Map<string, Palette>()
export function styleOf({ style }: Look): Style {
  const own = ownName(style as FontName)
  // Many fonts are only meant for headings, so the other words stay easy to read.
  if (own) return { name: own, heading: `own:${own}`, body: 'hanken', wide: widthOfOwn(own), button: 'rounded' }
  return STYLES[style as AppStyle] ?? STYLES.modern
}
