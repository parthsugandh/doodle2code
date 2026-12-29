import { fontReady, fontStyle, type WordStyle } from '../fonts'
import { sizeOfText } from '../measure'
import { likeFont } from '../pdfWords'
import { PAGE_WIDTH } from '../site'
import type { Content } from '../things'
import { hexOf, type Rgb } from './colors'
import { amount, isOn, kid, kids, type Palette } from './deck'
import { fillIn, plainColor, type Fill } from './paint'

export type TextContent = Extract<Content, { type: 'text' }>
/** One text, and where its left top corner is in the shape. */
export type Block = { content: TextContent; left: number; top: number }

/** All that says how the words in a shape look. In every list, the first one that says something wins. */
export type Words = {
  body: Element // the paragraphs
  frames: Element[] // how they stand in the shape
  styles: Element[] // how they look, for each level of a list
  usual: Element[] // and how all words look when the shape does not say
  fonts: Element | null // the two fonts of the theme
  palette: Palette
  color?: Rgb // from the style of the shape or table; it goes before the usual look
  bold?: boolean
  room: { left: number; top: number; width: number; height: number }
}

const POINT = 12_700
const USUAL_LINE = 1.2 // what PowerPoint calls single
const SMALLEST_FIT = 0.7
const SERIF = /georgia|cambria|garamond|palatino|antiqua|constantia|times|bookman|century(?! ?gothic)|serif(?!.*sans)/i

type Look = Pick<WordStyle, 'face' | 'bold' | 'italic' | 'underline' | 'strike' | 'align'> & { color: string; size: number }
type Paragraph = { text: string; look: Look; line: number; before: number; after: number; indent: number }

const first = <T>(from: Element[], find: (el: Element) => T | null | undefined): T | undefined => {
  for (const el of from) {
    const found = find(el)
    if (found !== null && found !== undefined) return found
  }
}

/** Puts the words of a shape in its room, in the fonts of the app. */
export async function layWords(words: Words, own: string[], unit: number): Promise<Block[]> {
  const { frames, room } = words
  const fit = first(frames, (el) => kid(el, 'normAutofit') ?? kid(el, 'noAutofit') ?? kid(el, 'spAutoFit'))
  const scale = (amount(fit, 'fontScale') ?? 100_000) / 100_000
  const tighter = (amount(fit, 'lnSpcReduction') ?? 0) / 100_000
  const paragraphs = paragraphsOf(words, scale, tighter, own, unit)
  if (!paragraphs.some((p) => p.text.trim())) return []

  const inset = (side: string, usual: number) => (first(frames, (el) => amount(el, side)) ?? usual) * unit
  const [left, top] = [room.left + inset('lIns', 91_440), room.top + inset('tIns', 45_720)]
  const width = Math.max(8, room.left + room.width - inset('rIns', 91_440) - left)
  const height = room.top + room.height - inset('bIns', 45_720) - top
  const wraps = first(frames, (el) => el.getAttribute('wrap')) !== 'none'

  for (const { look, text } of paragraphs) await fontReady({ font: 'body', ...look, text })
  const lay = (size: number) => blocksOf(paragraphs, wraps ? width : undefined, size)
  let blocks = lay(1)
  // The fonts of the app can be a bit wider, and then a line more would not fit.
  for (let size = 0.96; blocks.height > height * 1.03 && size >= SMALLEST_FIT; size -= 0.04) {
    const smaller = lay(size)
    if (smaller.height <= height * 1.03) blocks = smaller
  }

  const anchor = first(frames, (el) => el.getAttribute('anchor')) ?? 't'
  let down = top + (anchor === 'ctr' ? (height - blocks.height) / 2 : anchor === 'b' ? height - blocks.height : 0)
  const inMiddle = first(frames, (el) => (el.hasAttribute('anchorCtr') ? isOn(el, 'anchorCtr') : undefined))
  return blocks.found.flatMap(({ content, indent, before, tall }) => {
    const free = width - indent - content.width
    const share = { left: 0, center: 0.5, right: 1 }[content.align ?? (inMiddle ? 'center' : 'left')]
    const at = { left: left + indent + free * share, top: down + before }
    down += before + tall
    if (!content.text.trim()) return []
    // The room is often just as wide as the word in it, and yours may be longer.
    const oneLine = content.height < 1.5 * content.line! * content.size!
    const roomy = Math.min(PAGE_WIDTH, Math.ceil(content.room! + 3 * content.size!))
    return [{ content: oneLine ? { ...content, room: Math.max(content.room!, roomy) } : content, ...at }]
  })
}

function paragraphsOf({ body, styles, usual, fonts, palette, color, bold }: Words, scale: number, tighter: number, own: string[], unit: number) {
  const counts: number[] = []
  return kids(body, 'p').map((p): Paragraph => {
    const says = kid(p, 'pPr')
    const level = amount(says, 'lvl') ?? 0
    const atLevel = (s: Element) => kid(s, `lvl${level + 1}pPr`) ?? kid(s, 'defPPr')
    const levels = [says, ...styles.map(atLevel), ...usual.map(atLevel)].filter((el) => el !== null)
    const runs = kids(p).flatMap((el) => {
      if (el.localName === 'br') return [{ text: '\n', el: kid(el, 'rPr') }]
      if (el.localName === 'fld' && el.getAttribute('type') === 'slidenum') return []
      return el.localName === 'r' || el.localName === 'fld' ? [{ text: kid(el, 't')?.textContent ?? '', el: kid(el, 'rPr') }] : []
    })
    // Of a few looks in one paragraph, the one of most of the letters is used.
    const longest = runs.reduce<(typeof runs)[number] | undefined>((a, b) => (a && a.text.length >= b.text.length ? a : b), undefined)
    const its = [longest?.el ?? kid(p, 'endParaRPr'), ...styles.map((s) => kid(atLevel(s), 'defRPr'))].filter((el) => el !== null)
    const looks = [...its, ...usual.flatMap((s) => kid(atLevel(s), 'defRPr') ?? [])]
    const capital = first(looks, (el) => el.getAttribute('cap')) === 'all'
    // Some files keep a new line inside a text as this letter.
    const text = runs.map((run) => run.text.replace(/\v|_x000B_/g, '\n')).join('')

    const size = ((first(looks, (el) => amount(el, 'sz')) ?? 1800) / 100) * POINT * scale * unit
    const paint = first(color ? its : looks, fillIn)
    const said = paint && plainColor({ el: paint, palette } as Fill)
    const face = first(looks, (el) => kid(el, 'latin'))
    const align = first(levels, (el) => el.getAttribute('algn'))
    const thick = first(bold ? its : looks, (el) => (el.hasAttribute('b') ? isOn(el, 'b') : undefined)) ?? bold
    const like = likeFont(...fontOf(face, fonts), own)
    const mark = bulletOf(levels, level, counts, text.trim() !== '')
    const space = (name: string) => {
      const el = first(levels, (l) => kid(l, name))
      const points = amount(kid(el, 'spcPts'), 'val')
      return points === undefined ? ((amount(kid(el, 'spcPct'), 'val') ?? 0) / 100_000) * size * USUAL_LINE : (points / 100) * POINT * unit
    }
    const apart = first(levels, (l) => kid(l, 'lnSpc'))
    const exact = amount(kid(apart, 'spcPts'), 'val')
    const share = (amount(kid(apart, 'spcPct'), 'val') ?? 100_000) / 100_000 - tighter
    return {
      text: mark + (capital ? text.toUpperCase() : text),
      line: exact === undefined ? share * USUAL_LINE : ((exact / 100) * POINT * unit * scale) / size,
      before: space('spcBef'),
      after: space('spcAft'),
      indent: Math.max(0, (first(levels, (l) => amount(l, 'marL')) ?? 0) + (mark ? (first(levels, (l) => amount(l, 'indent')) ?? 0) : 0)) * unit,
      look: {
        ...like,
        bold: thick || like.bold,
        ...(first(looks, (el) => (el.hasAttribute('i') ? isOn(el, 'i') : undefined)) && { italic: true }),
        ...(/^(?!none)./.test(first(looks, (el) => el.getAttribute('u')) ?? '') && { underline: true }),
        ...(/^(sng|dbl)Strike$/.test(first(looks, (el) => el.getAttribute('strike')) ?? '') && { strike: true }),
        ...(align === 'ctr' && { align: 'center' as const }),
        ...(align === 'r' && { align: 'right' as const }),
        color: hexOf(said ?? color ?? palette.theme.get(palette.names.get('tx1') ?? 'dk1') ?? { r: 0, g: 0, b: 0, a: 1 }),
        size,
      },
    }
  })
}

/** The name of a font, and what sort it is. */
function fontOf(face: Element | undefined, fonts: Element | null): [string, string] {
  let name = face?.getAttribute('typeface') || '+mn-lt'
  if (name.startsWith('+')) name = kid(fonts, name.startsWith('+mj') ? 'majorFont' : 'minorFont', 'latin')?.getAttribute('typeface') ?? ''
  const sort = Number(face?.getAttribute('pitchFamily') ?? 0) >> 4
  return [name, sort === 1 || SERIF.test(name) ? 'serif' : sort === 3 ? 'monospace' : 'sans-serif']
}

/** The dot or the number before a line of a list. */
function bulletOf(levels: Element[], level: number, counts: number[], hasWords: boolean): string {
  const kind = first(levels, (el) => kids(el).find((k) => ['buNone', 'buChar', 'buAutoNum', 'buBlip'].includes(k.localName)))
  counts.length = level + 1
  if (!hasWords || !kind || kind.localName === 'buNone') {
    if (hasWords) counts[level] = 0
    return ''
  }
  if (kind.localName === 'buAutoNum') {
    counts[level] = counts[level] ? counts[level] + 1 : (amount(kind, 'startAt') ?? 1)
    return `${counts[level]}. `
  }
  const mark = kind.getAttribute('char') ?? '•'
  // In fonts such as Wingdings, a letter is a drawing.
  const drawn = first(levels, (el) => kid(el, 'buFont'))?.getAttribute('typeface') ?? ''
  return `${/dings|symbol/i.test(drawn) || /[\uE000-\uF8FF]/.test(mark) ? '•' : mark} `
}

type Laid = { content: TextContent; indent: number; before: number; tall: number }

/** Paragraphs that look the same become one text, so that you can change them together. */
function blocksOf(paragraphs: Paragraph[], width: number | undefined, smaller: number): { found: Laid[]; height: number } {
  const groups: Paragraph[][] = []
  const keyOf = ({ look, line, indent }: Paragraph) => JSON.stringify([look, line, indent])
  for (const paragraph of paragraphs) {
    const group = groups.at(-1)
    const last = group?.at(-1)
    const near = last && last.after + paragraph.before <= 0.75 * paragraph.look.size
    if (group && near && last.text.trim() && paragraph.text.trim() && keyOf(last) === keyOf(paragraph)) group.push(paragraph)
    else groups.push([paragraph])
  }
  const found = groups.map((group, i): Laid => {
    const [{ look, line, indent, before }] = group
    const size = Math.round(look.size * smaller * 10) / 10
    const text = group.map((p) => p.text.trimEnd()).join('\n')
    const style = {
      ...look,
      font: size >= 34 ? ('heading' as const) : ('body' as const),
      size,
      room: Math.max(8, Math.ceil(width === undefined ? 4000 : width - indent)),
    }
    const plain = sizeOfText({ text, ...style, line })
    // The room between its paragraphs is spread over all of its lines.
    const between = group.slice(1).reduce((sum, p, n) => sum + p.before + group[n].after, 0) * smaller
    const tall = plain.height + between
    const lines = Math.max(1, Math.round(plain.height / (line * size)))
    const spread = Math.round((tall / lines / size) * 100) / 100
    const box = between ? sizeOfText({ text, ...style, line: spread }) : plain
    return {
      content: { type: 'text', text, ...style, line: spread, ...box },
      indent,
      before: i === 0 ? 0 : (before + groups[i - 1].at(-1)!.after) * smaller,
      tall,
    }
  })
  return { found, height: found.reduce((sum, { before, tall }) => sum + before + tall, 0) }
}

/** Words on their side cannot be text in the app, so they are drawn in the picture. */
export function drawWords(pen: CanvasRenderingContext2D, { content, left, top }: Block) {
  const { fontFamily, fontWeight, fontStyle: slant = 'normal' } = fontStyle(content)
  const [size, line] = [content.size!, content.line! * content.size!]
  pen.font = `${slant} ${fontWeight} ${size}px ${fontFamily}`
  pen.fillStyle = content.color
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText('x')
  const share = { left: 0, center: 0.5, right: 1 }[content.align ?? 'left']
  let y = top + (line - up - down) / 2 + up
  for (const part of content.text.split('\n')) {
    const lines = ['']
    for (const word of part.split(/(?<= )/)) {
      if (lines.at(-1) && pen.measureText((lines.at(-1) + word).trimEnd()).width > content.room! + 1) lines.push('')
      lines[lines.length - 1] += word
    }
    for (const words of lines) {
      pen.fillText(words.trimEnd(), left + (content.width - pen.measureText(words.trimEnd()).width) * share, y)
      y += line
    }
  }
}
