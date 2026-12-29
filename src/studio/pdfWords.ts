import type { FontName, WordStyle } from './fonts'
import { readFileName } from './ownFonts'

/** One bit of text as a PDF keeps it, often no more than a word. Sizes are in page units. */
export type Piece = {
  text: string
  left: number
  right: number
  baseline: number // the line the letters stand on
  size: number
  font: string // which font of the PDF
}

/** Words that belong together: a heading, or a few lines of text. */
export type Paragraph = {
  lines: string[]
  left: number
  right: number
  top: number // the baseline of the first line
  bottom: number // and of the last
  size: number
  font: string
  align: 'left' | 'center' | 'right'
}

const near = (a: number, b: number, slack: number) => Math.abs(a - b) <= slack

/** Letters a PDF has no real names for come out as nonsense. Those are better left in the picture. */
export function readable(text: string): boolean {
  const letters = [...text]
  const strange = letters.filter((c) => /[\p{Co}\p{Cn}\p{Cc}\uFFFD]/u.test(c)).length
  return letters.length > 0 && strange === 0
}

/** Puts the pieces back together to lines. A wide gap means it is something else next to it. */
export function linesOf(pieces: Piece[]): Piece[] {
  const lines: (Piece & { longest: number })[] = []
  for (const piece of pieces) {
    if (!piece.text.trim()) continue
    const line = lines.findLast(
      (l) =>
        near(l.baseline, piece.baseline, 0.2 * l.size) &&
        near(l.size, piece.size, 0.15 * l.size) &&
        piece.left - l.right > -0.4 * l.size &&
        piece.left - l.right < 1.1 * l.size,
    )
    if (!line) {
      lines.push({ ...piece, longest: piece.text.length })
      continue
    }
    const apart = piece.left - line.right > 0.16 * line.size && !/\s$/.test(line.text) && !/^\s/.test(piece.text)
    line.text += (apart ? ' ' : '') + piece.text
    line.right = Math.max(line.right, piece.right)
    // A few bold words in a line do not make all of it bold.
    if (piece.text.length > line.longest) [line.font, line.longest] = [piece.font, piece.text.length]
  }
  return lines.map(({ text, left, right, baseline, size, font }) => ({ text: text.trim(), left, right, baseline, size, font }))
}

/** Lines right below each other, in the same letters and neatly in line, are one text. */
export function paragraphsOf(lines: Piece[], pageWidth: number): Paragraph[] {
  const found: (Paragraph & { gap?: number; aligned: Paragraph['align'][] })[] = []
  for (const line of lines) {
    const middle = (line.left + line.right) / 2
    const slack = Math.max(2, 0.15 * line.size)
    const fits = (p: Paragraph): Paragraph['align'][] => [
      ...(near(p.left, line.left, slack) ? (['left'] as const) : []),
      ...(near((p.left + p.right) / 2, middle, slack) ? (['center'] as const) : []),
      ...(near(p.right, line.right, slack) ? (['right'] as const) : []),
    ]
    const above = found.findLast((p) => {
      const gap = line.baseline - p.bottom
      return (
        p.font === line.font &&
        near(p.size, line.size, 0.05 * p.size) &&
        gap > 0.8 * p.size &&
        gap < 2 * p.size &&
        (p.gap === undefined || near(p.gap, gap, 0.12 * p.gap)) &&
        fits(p).some((way) => p.aligned.includes(way))
      )
    })
    if (above) {
      above.aligned = above.aligned.filter((way) => fits(above).includes(way))
      above.gap ??= line.baseline - above.bottom
      above.lines.push(line.text)
      above.left = Math.min(above.left, line.left)
      above.right = Math.max(above.right, line.right)
      above.bottom = line.baseline
      continue
    }
    found.push({
      lines: [line.text],
      left: line.left,
      right: line.right,
      top: line.baseline,
      bottom: line.baseline,
      size: line.size,
      font: line.font,
      align: 'left',
      aligned: ['left', 'center', 'right'],
    })
  }
  return found.map(({ aligned, lines, left, right, top, bottom, size, font }) => {
    const text = { lines, left, right, top, bottom, size, font }
    // One line can be anything. In the middle of the page it stays there when you change it.
    const alone = text.lines.length === 1
    const inMiddle = near((text.left + text.right) / 2, pageWidth / 2, 0.01 * pageWidth) && text.left > 0.1 * pageWidth
    return { ...text, align: alone ? (inMiddle ? 'center' : 'left') : aligned[0] }
  })
}

const ALIKE: [RegExp, FontName][] = [
  [/marcellus|cinzel|trajan/, 'marcellus'],
  [/playfair|dmserif|abril|yeseva/, 'playfair'],
  [/bodoni|didot/, 'bodoni'],
  [/garamond|cormorant/, 'garamond'],
  [/baskerville|times|tinos|liberationserif/, 'baskerville'],
  [/rokkitt|slab|rockwell|arvo/, 'rokkitt'],
  [/anton|bebas|oswald|leaguegothic|impact|condensed/, 'anton'],
  [/poppins|montserrat|gotham|raleway|quicksand|urbanist/, 'poppins'],
  [/jost|futura|centurygothic|josefin|leaguespartan|glacial/, 'jost'],
  [/spacegrotesk/, 'space'],
  [/syne|unbounded/, 'syne'],
  [/fredoka|baloo|chewy/, 'fredoka'],
  [/nunito/, 'nunito'],
  [/cabin|lato/, 'cabin'],
  [/hanken/, 'hanken'],
  [/marker/, 'marker'],
  [/pacifico|lobster/, 'pacifico'],
  [/patrick|indieflower|handwrit/, 'patrick'],
  [/caveat|dancing|shadows/, 'caveat'],
  [/vibes|script|allura|brush|parisienne|sacramento/, 'vibes'],
  [/typewriter|specialelite/, 'typewriter'],
  [/mono|courier|consol/, 'mono'],
]

/**
 * The font closest to the one in the PDF: your own when you added it, or else one of the app that looks like it.
 * `sort` is what the PDF says about it, such as "serif".
 */
export function likeFont(pdfName: string, sort: string, own: string[]): Pick<WordStyle, 'face' | 'bold' | 'italic'> {
  const { family, weight, italic } = readFileName(pdfName.replace(/^[A-Z]{6}\+/, '').replace(/(PS)?MT\b/g, '').replace(',', '-'))
  const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
  const name = plain(family)
  const mine = own.find((font) => plain(font) === name)
  const face: FontName =
    (mine ? (`own:${mine}` as const) : undefined) ??
    ALIKE.find(([known]) => known.test(name))?.[1] ??
    (sort.includes('mono') ? 'mono' : /(^|[^-])serif/.test(sort) ? 'lora' : 'inter')
  return { face, bold: Number(weight) >= 600, ...(italic && { italic }) }
}
