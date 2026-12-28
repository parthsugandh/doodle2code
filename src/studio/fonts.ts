import type { CSSProperties } from 'react'
import '@fontsource-variable/bodoni-moda'
import '@fontsource-variable/cabin'
import '@fontsource-variable/eb-garamond'
import '@fontsource-variable/fredoka'
import '@fontsource-variable/inter'
import '@fontsource-variable/jost'
import '@fontsource-variable/libre-baskerville'
import '@fontsource-variable/lora'
import '@fontsource-variable/nunito-sans'
import '@fontsource-variable/playfair-display'
import '@fontsource-variable/rokkitt'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/syne'
import '@fontsource/anton'
import '@fontsource/great-vibes'
import '@fontsource/pacifico'
import '@fontsource/patrick-hand'
import '@fontsource/permanent-marker'
import '@fontsource/poppins/400.css'
import '@fontsource/poppins/600.css'
import '@fontsource/space-mono/400.css'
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
  caveat: { name: 'Caveat', family: 'Caveat, cursive', heading: 600, body: 600 },
  marker: { name: 'Marker', family: "'Permanent Marker', cursive", heading: 400, body: 400 },
  pacifico: { name: 'Pacifico', family: 'Pacifico, cursive', heading: 400, body: 400, tall: true },
  vibes: { name: 'Great Vibes', family: "'Great Vibes', cursive", heading: 400, body: 400, tall: true },
  typewriter: { name: 'Typewriter', family: "'Special Elite', monospace", heading: 400, body: 400 },
  mono: { name: 'Mono', family: "'Space Mono', monospace", heading: 700, body: 400 },
} satisfies Record<string, Font>
export type FontName = keyof typeof FONTS

type Styled = { font: 'heading' | 'body'; face?: FontName }

/** Until you pick a font, a heading and a text each have their own. */
export function faceOfWords({ font, face }: Styled): FontName {
  if (face && face in FONTS) return face
  return font === 'heading' ? 'marcellus' : 'hanken'
}

export function fontStyle(words: Styled): CSSProperties {
  const font: Font = FONTS[faceOfWords(words)]
  return {
    fontFamily: font.family,
    fontWeight: font[words.font],
    ...(font.tall && words.font === 'heading' && { lineHeight: 1.4 }),
  }
}

/** Waits until the letters are there, because only then can they be measured. */
export async function fontReady(words: Styled & { text: string }) {
  const { fontFamily, fontWeight } = fontStyle(words)
  // Offline, it goes on with the font that the browser shows instead.
  await document.fonts.load(`${fontWeight} 20px ${fontFamily}`, words.text || 'a').catch(() => {})
}
