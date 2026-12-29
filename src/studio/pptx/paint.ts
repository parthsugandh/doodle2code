import { cssOf, type Rgb } from './colors'
import { amount, colorIn, isOff, kid, kids, type Deck, type Palette, type Part } from './deck'
import type { Outline } from './geometry'

/** Everything here is measured in the units of the page, from the unit of PowerPoint. */
export type Box = { x: number; y: number; w: number; h: number }
type Pen = CanvasRenderingContext2D

/** A color, a gradient or a picture, and the file that a picture in it comes from. */
export type Fill = { el: Element; part: Part; palette: Palette }

const FILLS = ['noFill', 'solidFill', 'gradFill', 'blipFill', 'pattFill', 'grpFill']
export const fillIn = (el: Element | null | undefined) => kids(el).find((k) => FILLS.includes(k.localName))

/** One color for all of it, for words. */
export function plainColor({ el, palette }: Fill): Rgb | undefined {
  if (el.localName === 'gradFill') return colorIn(kid(el, 'gsLst', 'gs'), palette)
  if (el.localName === 'pattFill') return colorIn(kid(el, 'fgClr'), palette)
  return el.localName === 'solidFill' ? colorIn(el, palette) : undefined
}

function gradient(pen: Pen, { el, palette }: Fill, { x, y, w, h }: Box) {
  const stops = kids(kid(el, 'gsLst'), 'gs')
    .map((stop) => ({ at: (amount(stop, 'pos') ?? 0) / 100_000, color: colorIn(stop, palette) }))
    .filter((stop): stop is { at: number; color: Rgb } => stop.color !== undefined)
  const path = kid(el, 'path')
  let blend: CanvasGradient
  if (path) {
    const middle = kid(path, 'fillToRect')
    const [l, t, r, b] = ['l', 't', 'r', 'b'].map((side) => (amount(middle, side) ?? 0) / 100_000)
    const [cx, cy] = [x + (w * (l + 1 - r)) / 2, y + (h * (t + 1 - b)) / 2]
    blend = pen.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(Math.max(cx - x, x + w - cx), Math.max(cy - y, y + h - cy)))
  } else {
    const angle = ((amount(kid(el, 'lin'), 'ang') ?? 0) / 21_600_000) * 2 * Math.PI
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
    const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2
    const [cx, cy] = [x + w / 2, y + h / 2]
    blend = pen.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half)
  }
  for (const { at, color } of stops) blend.addColorStop(Math.min(1, Math.max(0, at)), cssOf(color))
  return blend
}

/** A pattern of dots or lines becomes the color that you see from a distance. */
function fromAfar({ el, palette }: Fill): Rgb | undefined {
  const [dots, under] = ['fgClr', 'bgClr'].map((name) => colorIn(kid(el, name), palette))
  if (!dots || !under) return under ?? dots
  const share = Number(/^pct(\d+)$/.exec(el.getAttribute('prst') ?? '')?.[1] ?? 30) / 100
  const mix = (a: number, b: number) => a * share + b * (1 - share)
  return { r: mix(dots.r, under.r), g: mix(dots.g, under.g), b: mix(dots.b, under.b), a: mix(dots.a, under.a) }
}

/** Fills an outline, or the whole box. Says whether it could. */
export async function fillWith(pen: Pen, fill: Fill, shape: Path2D, box: Box, deck: Deck, unit: number): Promise<boolean> {
  const { el, palette } = fill
  if (el.localName === 'noFill') return true
  if (el.localName === 'blipFill') return drawPicture(pen, fill, shape, box, deck, unit)
  if (el.localName === 'gradFill') pen.fillStyle = gradient(pen, fill, box)
  else {
    const color = el.localName === 'pattFill' ? fromAfar(fill) : colorIn(el, palette)
    if (!color) return true
    pen.fillStyle = cssOf(color)
  }
  pen.fill(shape, 'evenodd')
  return true
}

async function drawPicture(pen: Pen, { el, part }: Fill, shape: Path2D, box: Box, deck: Deck, unit: number) {
  const blip = kid(el, 'blip')
  const path = part.find(blip, 'embed')
  const image = path ? await deck.picture(path) : null
  if (!image) return false
  const side = (from: Element | null, name: string) => (amount(from, name) ?? 0) / 100_000
  const [width, height] = [image.naturalWidth || 300, image.naturalHeight || 300]
  pen.save()
  pen.clip(shape, 'evenodd')
  pen.globalAlpha *= (amount(kid(blip, 'alphaModFix'), 'amt') ?? 100_000) / 100_000
  const tile = kid(el, 'tile')
  if (tile) {
    const pattern = pen.createPattern(image, 'repeat')
    const size = 9525 * unit // one dot of the picture
    pattern?.setTransform(
      new DOMMatrix([
        size * ((amount(tile, 'sx') ?? 100_000) / 100_000), 0, 0,
        size * ((amount(tile, 'sy') ?? 100_000) / 100_000),
        box.x + (amount(tile, 'tx') ?? 0) * unit, box.y + (amount(tile, 'ty') ?? 0) * unit,
      ]),
    )
    pen.fillStyle = pattern ?? 'transparent'
    pen.fillRect(box.x, box.y, box.w, box.h)
  } else {
    // First which part of the picture, then where that goes. Both can also be less than nothing: some room around it.
    const [cut, place] = [kid(el, 'srcRect'), kid(el, 'stretch', 'fillRect')]
    const [l, t] = [side(cut, 'l'), side(cut, 't')]
    const [wide, tall] = [1 - l - side(cut, 'r'), 1 - t - side(cut, 'b')]
    if (wide > 0 && tall > 0) {
      const [x, y] = [box.x + box.w * side(place, 'l'), box.y + box.h * side(place, 't')]
      const w = (box.w * (1 - side(place, 'l') - side(place, 'r'))) / wide
      const h = (box.h * (1 - side(place, 't') - side(place, 'b'))) / tall
      // Safari draws nothing when it is asked for more than there is, so all of it is drawn and the rest is cut off.
      pen.drawImage(image, 0, 0, width, height, x - l * w, y - t * h, w, h)
    }
  }
  pen.restore()
  return true
}

const DASHES: Record<string, number[]> = {
  dot: [1, 3], sysDot: [1, 1], dash: [4, 3], sysDash: [3, 1], lgDash: [8, 3],
  dashDot: [4, 3, 1, 3], sysDashDot: [3, 1, 1, 1], lgDashDot: [8, 3, 1, 3], lgDashDotDot: [8, 3, 1, 3, 1, 3], sysDashDotDot: [3, 1, 1, 1, 1, 1],
}

/** `lines` says how a line looks, the most important first. */
export function strokeWith(pen: Pen, lines: Fill[], shape: Path2D, ends: Outline['ends'], box: Box, unit: number) {
  const said = <T>(find: (el: Element) => T | null | undefined) => {
    for (const line of lines) {
      const found = find(line.el)
      if (found !== null && found !== undefined) return { found, line }
    }
  }
  const fill = said(fillIn)
  if (!fill || fill.found.localName === 'noFill') return
  const paint = { ...fill.line, el: fill.found }
  const color = plainColor(paint)
  if (!color) return
  const width = Math.max(0.5, (said((el) => amount(el, 'w'))?.found ?? 9525) * unit)
  pen.strokeStyle = fill.found.localName === 'gradFill' ? gradient(pen, paint, box) : cssOf(color)
  pen.lineWidth = width
  const cap = said((el) => el.getAttribute('cap'))?.found
  pen.lineCap = cap === 'rnd' ? 'round' : cap === 'sq' ? 'square' : 'butt'
  pen.lineJoin = said((el) => kid(el, 'miter')) ? 'miter' : 'round'
  const dash = said((el) => kid(el, 'prstDash')?.getAttribute('val'))?.found
  pen.setLineDash((DASHES[dash ?? ''] ?? []).map((n) => n * width))
  pen.stroke(shape)
  pen.setLineDash([])
  if (!ends) return
  for (const [i, name] of ['headEnd', 'tailEnd'].entries()) {
    const head = said((el) => kid(el, name)?.getAttribute('type'))?.found
    if (!head || head === 'none') continue
    pen.fillStyle = cssOf(color)
    pen.save()
    pen.translate(ends[i].x, ends[i].y)
    pen.rotate(ends[i].angle)
    const size = Math.max(3 * width, 4)
    pen.beginPath()
    if (head === 'oval') pen.arc(0, 0, size / 2, 0, 2 * Math.PI)
    else if (head === 'diamond') for (const [x, y] of [[-0.5, 0], [0, 0.5], [0.5, 0], [0, -0.5]]) pen.lineTo(x * size, y * size)
    else for (const [x, y] of [[0, 0], [-1, 0.5], [head === 'stealth' ? -0.7 : -1, 0], [-1, -0.5]]) pen.lineTo(x * size, y * size)
    pen.closePath()
    pen.fill()
    pen.restore()
  }
}

/** Only for what is drawn next. */
export function castShadow(pen: Pen, effects: Element | null, palette: Palette, unit: number, scale: number) {
  const shadow = kid(effects, 'outerShdw')
  const color = colorIn(shadow, palette)
  if (!shadow || !color || isOff(shadow, 'on')) return
  const angle = ((amount(shadow, 'dir') ?? 0) / 21_600_000) * 2 * Math.PI
  const far = (amount(shadow, 'dist') ?? 0) * unit * scale
  pen.shadowColor = cssOf(color)
  pen.shadowBlur = (amount(shadow, 'blurRad') ?? 0) * unit * scale
  pen.shadowOffsetX = Math.cos(angle) * far
  pen.shadowOffsetY = Math.sin(angle) * far
}
export const noShadow = (pen: Pen) => (pen.shadowColor = 'transparent')
