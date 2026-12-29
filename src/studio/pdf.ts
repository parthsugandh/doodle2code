import {
  getDocument,
  GlobalWorkerOptions,
  OPS,
  Util,
  type PDFDocumentProxy,
  type PDFPageProxy,
} from 'pdfjs-dist/legacy/build/pdf.mjs'
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { fontReady, fontStyle, type WordStyle } from './fonts'
import { sizeOfText } from './measure'
import { linesOf, likeFont, paragraphsOf, readable, type Paragraph, type Piece } from './pdfWords'
import { PAGE_WIDTH, type Written } from './site'

/**
 * Opens a PDF. Each page becomes a picture without its words, and the words come next to it as
 * text that you can change. This file only loads when you choose a PDF, and nothing leaves your device.
 */
GlobalWorkerOptions.workerSrc = worker

// What some PDFs need besides: letters of Asian languages, usual fonts, and older kinds of pictures.
const extras = import.meta.glob<string>(
  [
    '/node_modules/pdfjs-dist/cmaps/*.bcmap',
    '/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}',
    '/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}*.{wasm,js}',
  ],
  { query: '?url&no-inline', import: 'default', eager: true },
)
class Extras {
  async fetch({ filename }: { filename: string }) {
    const address = Object.entries(extras).find(([path]) => path.endsWith(`/${filename}`))?.[1]
    const answer = address && (await fetch(address))
    if (!answer || !answer.ok) throw new Error(`No ${filename}`)
    return new Uint8Array(await answer.arrayBuffer())
  }
}

export type PdfPage = { picture: Blob; width: number; height: number; words: Written[] }

const SHARP = 2048 // px, how wide a page is drawn
const MOST_PIXELS = 8_000_000 // two of these have to fit in the memory of an iPad
const WORDS = [OPS.showText, OPS.showSpacedText, OPS.nextLineShowText, OPS.nextLineSetSpacingShowText]
const CUTS_OUT = 4 // words that a picture shows through

class LockedPdf extends Error {
  name = 'LockedPdf'
}

export async function readPdf(file: Blob, most: number, own: string[], onPage: (page: number, of: number) => void) {
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    BinaryDataFactory: Extras,
    useWorkerFetch: false,
    fontExtraProperties: true, // or else it keeps the names of the fonts to itself
  })
  try {
    const pdf: PDFDocumentProxy = await task.promise.catch((error: Error) => {
      throw error.name === 'PasswordException' ? new LockedPdf() : error
    })
    const pages: PdfPage[] = []
    const count = Math.min(pdf.numPages, most)
    for (let i = 1; i <= count; i++) {
      onPage(i, count)
      const page = await pdf.getPage(i)
      pages.push(await readPage(page, own))
      page.cleanup()
    }
    return { pages, left: pdf.numPages - count }
  } finally {
    await task.destroy()
  }
}

async function readPage(page: PDFPageProxy, own: string[]): Promise<PdfPage> {
  const { width, height } = page.getViewport({ scale: 1 })
  const sharp = Math.min(SHARP / width, Math.sqrt(MOST_PIXELS / (width * height)))
  const full = await drawPage(page, sharp, true)
  const bare = await drawPage(page, sharp, false)

  const unit = PAGE_WIDTH / width // from the PDF to page units
  const paragraphs = paragraphsOf(linesOf(await piecesOf(page, unit)), PAGE_WIDTH)
  const [all, rest] = [full, bare].map((c) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height))
  const styles = (await page.getTextContent()).styles

  const words: Written[] = []
  const free: Box[] = []
  for (const paragraph of paragraphs) {
    const box = roomOf(paragraph, full.width / PAGE_WIDTH, full)
    const color = colorOf(all, rest, box)
    if (!color) continue // it was never really there, as in a scan
    words.push(await write(paragraph, color, likeFont(nameOfFont(page, paragraph.font), styles[paragraph.font]?.fontFamily ?? '', own)))
    free.push(box)
  }
  // Whatever did not become text, such as words on their side, goes back into the picture.
  restore(all, rest, free)
  bare.getContext('2d')!.putImageData(rest, 0, 0)

  const picture = await new Promise<Blob>((resolve, reject) =>
    bare.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/jpeg', 0.92),
  )
  const size = { width: bare.width, height: bare.height }
  for (const canvas of [full, bare]) canvas.width = canvas.height = 0 // Safari only then gives the memory back
  return { picture, ...size, words }
}

async function drawPage(page: PDFPageProxy, scale: number, withWords: boolean) {
  const viewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  await page.render({
    canvas,
    viewport,
    background: '#ffffff',
    operationsFilter: withWords ? undefined : withoutWords(),
  }).promise
  return canvas
}

/** Skips the words, but not those that cut a shape out of a picture. */
function withoutWords() {
  const before: number[] = []
  let mode = 0
  return (i: number, { fnArray, argsArray }: { fnArray: number[]; argsArray: unknown[][] }) => {
    const step = fnArray[i]
    if (step === OPS.save || step === OPS.paintFormXObjectBegin || step === OPS.beginGroup) before.push(mode)
    if (step === OPS.restore || step === OPS.paintFormXObjectEnd || step === OPS.endGroup) mode = before.pop() ?? 0
    if (step === OPS.setTextRenderingMode) mode = Number(argsArray[i][0])
    return !WORDS.includes(step) || (mode & CUTS_OUT) !== 0
  }
}

async function piecesOf(page: PDFPageProxy, unit: number): Promise<Piece[]> {
  const { transform } = page.getViewport({ scale: unit })
  const { items } = await page.getTextContent()
  return items.flatMap((item) => {
    if (!('str' in item)) return []
    const [a, b, c, d, left, baseline] = Util.transform(transform, item.transform) as number[]
    const straight = a > 0 && Math.abs(b) < 0.01 * a && Math.abs(c) < 0.4 * Math.abs(d) && d < 0
    if (!straight || item.dir === 'ttb' || !readable(item.str)) return []
    return { text: item.str, left, right: left + item.width * unit, baseline, size: Math.hypot(c, d), font: item.fontName }
  })
}

function nameOfFont(page: PDFPageProxy, font: string): string {
  return page.commonObjs.has(font) ? (page.commonObjs.get(font)?.name ?? '') : ''
}

type Box = { left: number; top: number; right: number; bottom: number }

function roomOf({ left, right, top, bottom, size }: Paragraph, scale: number, { width, height }: HTMLCanvasElement): Box {
  return {
    left: Math.max(0, Math.floor((left - size * 0.3) * scale)),
    right: Math.min(width, Math.ceil((right + size * 0.3) * scale)),
    top: Math.max(0, Math.floor((top - size * 1.1) * scale)),
    bottom: Math.min(height, Math.ceil((bottom + size * 0.4) * scale)),
  }
}

const differs = (a: Uint8ClampedArray, b: Uint8ClampedArray, i: number) =>
  Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])

/** The color of words is the one most of the pixels have that are only there with them. */
function colorOf(all: ImageData, rest: ImageData, { left, right, top, bottom }: Box): string | null {
  const shades = new Map<number, { weight: number; sum: number[] }>()
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const i = (y * all.width + x) * 4
      const by = differs(all.data, rest.data, i)
      if (by < 24) continue
      const [r, g, b] = all.data.subarray(i, i + 3)
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
      const shade = shades.get(key) ?? { weight: 0, sum: [0, 0, 0] }
      // The soft edges of letters count for less than their middle.
      shade.weight += by
      for (const [c, value] of [r, g, b].entries()) shade.sum[c] += value * by
      shades.set(key, shade)
    }
  }
  if (!shades.size) return null
  const { weight, sum } = [...shades.values()].reduce((a, b) => (b.weight > a.weight ? b : a))
  return `#${sum.map((c) => Math.round(c / weight).toString(16).padStart(2, '0')).join('')}`
}

function restore(all: ImageData, rest: ImageData, free: Box[]) {
  const { width, height } = all
  for (let y = 0; y < height; y++) {
    const here = free.filter((box) => y >= box.top && y < box.bottom)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      if (differs(all.data, rest.data, i) === 0 || here.some((box) => x >= box.left && x < box.right)) continue
      for (const c of [0, 1, 2]) rest.data[i + c] = all.data[i + c]
    }
  }
}

/** Sets the words in a font of the app, as wide as they were and on the same line. */
async function write(paragraph: Paragraph, color: string, look: Pick<WordStyle, 'face' | 'bold' | 'italic'>): Promise<Written> {
  const { lines, left, right, top, bottom, align } = paragraph
  const text = lines.join('\n')
  const room = Math.min(PAGE_WIDTH, Math.ceil((right - left) * 1.15 + paragraph.size))
  const apart = lines.length > 1 ? (bottom - top) / (lines.length - 1) : paragraph.size * 1.2
  const style = (size: number) => ({
    font: size >= 34 ? ('heading' as const) : ('body' as const),
    ...look,
    size: Math.round(size * 10) / 10,
    line: Math.round((apart / size) * 100) / 100,
    room,
    ...(align !== 'left' && { align }),
  })
  await fontReady({ ...style(paragraph.size), text })
  const wide = sizeOfText({ text, ...style(paragraph.size), room: PAGE_WIDTH * 2 }).width
  const size = paragraph.size * Math.min(1.12, Math.max(0.75, (right - left) / wide))
  const words = style(size)
  const box = sizeOfText({ text, ...words })

  // Where the letters stand inside the first line of the box.
  const pen = document.createElement('canvas').getContext('2d')!
  const { fontFamily, fontWeight, fontStyle: slant = 'normal' } = fontStyle(words)
  pen.font = `${slant} ${fontWeight} ${words.size}px ${fontFamily}`
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText('x')
  const stand = (words.line * words.size - up - down) / 2 + up

  const middle = { left: left + box.width / 2, center: (left + right) / 2, right: right - box.width / 2 }[align]
  return { content: { type: 'text', text, color, ...words, ...box }, middle: [middle, top - stand + box.height / 2] }
}
