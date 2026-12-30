import type { Point } from '../shape/geometry'
import type { Answer, Ask, Detail } from '../shape/shapes.worker'
import { loosen } from '../shape/pieces'
import type { Pixels } from '../shape/trace'
import { moveShape, newId, readPath, type Box, type Paint, type Shape } from '../shape/vector'
import { NoOutline, outlinesOf } from './outlines'
import { boxAround, type Thing } from './things'

/** One picture, and where it is on the slide. It can be traced again with more or less detail. `crisp` leaves out its shadows. */
export type Source = { image: CanvasImageSource; from: Box; to: Box; flat: boolean; crisp?: boolean }
/** What you circled, as shapes. Everything is where it was on the slide, in page units. */
export type Captured = { shapes: Shape[]; sources: Map<number, Source>; detail: Detail; text: string }

/** Part of what you circled: shapes that are ready, or a picture that still has to be traced. */
type Layer = Shape[] | Source

const LARGE = 1400 // px, for a logo
const BLOWN = 4 // a small picture is made this much larger at most
const SIZES: Record<Detail, number> = { simple: 700, medium: 900, fine: 1100 } // px, for a photo
const MORE = 40 // units around a thing, for what sticks out of it such as the tail of a letter
const PATIENCE = 14_000 // ms

type Place = { left: number; top: number; zoom: number } // of the slide on the screen

/** Turns what you see into shapes: words, drawings, drawn backgrounds, and pictures. */
export async function capture(elements: Element[], things: Thing[], place: Place): Promise<Captured> {
  const layers: Layer[] = []
  const said: string[] = []
  for (const element of elements) {
    const thing = things.find((one) => String(one.id) === (element as HTMLElement).dataset.thing)
    layers.push(...(await layersOf(element, thing, place)))
    said.push(element.querySelector('img')?.alt || (element as HTMLElement).innerText?.trim() || '')
  }
  const sources = new Map<number, Source>()
  const shapes: Shape[] = []
  let detail: Detail = 'simple'
  for (const layer of layers) {
    if (Array.isArray(layer)) {
      shapes.push(...layer)
      continue
    }
    const clean = await traceClean(layer)
    if (!clean) [layer.flat, detail] = [false, 'medium']
    const traced = clean ?? (await traceAgain(layer, 'medium'))
    traced.forEach(({ id }) => sources.set(id, layer))
    shapes.push(...traced)
  }
  return { shapes, sources, detail, text: said.filter(Boolean).join(' ') }
}

async function layersOf(element: Element, thing: Thing | undefined, place: Place): Promise<Layer[]> {
  if (thing && (thing.solid || element.querySelector('canvas, .glass-pane, svg [filter]'))) return [await drawn(thing)]
  // What moves on its own would be caught halfway.
  const still = document.createElement('style')
  still.textContent = '.thing .motion, .thing .motion * { animation: none !important; transition: none !important; }'
  document.head.append(still)
  try {
    return await read(element, place)
  } catch (error) {
    if (!(error instanceof NoOutline) || !thing) throw error
    return [await drawn(thing)]
  } finally {
    still.remove()
  }
}

/** What only looks right on the page, such as glass or 3D, is drawn as a picture first. */
async function drawn(thing: Thing): Promise<Source> {
  const { drawThings, LONGEST, ROOM, WIDE } = await import('../code/picture')
  const image = await opened(await drawThings([thing]))
  const box = boxAround([thing])
  const grow = (LONGEST / Math.max(box.width, box.height)) * (WIDE / 1024) // px of the picture in one page unit
  const room = (ROOM - MORE) * (WIDE / 1024)
  const more = (MORE * (WIDE / 1024)) / grow
  const to = { left: box.left - more, top: box.top - more, width: box.width + 2 * more, height: box.height + 2 * more }
  return { image, from: { left: room, top: room, width: to.width * grow, height: to.height * grow }, to, flat: true, crisp: true }
}

async function read(node: Node, place: Place): Promise<Layer[]> {
  const toSlide = ([x, y]: Point): Point => [(x - place.left) / place.zoom, (y - place.top) / place.zoom]
  if (node instanceof Text) {
    if (!node.data.trim()) return []
    return [(await outlinesOf(node)).map((shape) => moveShape(plain(shape), toSlide, 1 / place.zoom))]
  }
  if (!(node instanceof Element) || node.matches('.resize, .link-handle, .turn-handle, .ripple')) return []
  const look = getComputedStyle(node)
  if (look.display === 'none' || look.visibility === 'hidden') return []
  if (node instanceof SVGSVGElement) {
    const shapes = readSvg(node)
    return shapes ? [shapes.map((shape) => moveShape(shape, toSlide, 1 / place.zoom))] : []
  }
  if (node instanceof HTMLImageElement) return [await readPicture(node, look.objectFit === 'cover', toSlide)]
  const layers: Layer[] = []
  for (const child of node.childNodes) layers.push(...(await read(child, place)))
  return layers
}

async function readPicture(img: HTMLImageElement, covers: boolean, toSlide: (point: Point) => Point): Promise<Layer> {
  const file = await (await fetch(img.src)).blob()
  const { left, top, right, bottom } = img.getBoundingClientRect()
  const [[x, y], [endX, endY]] = [toSlide([left, top]), toSlide([right, bottom])]
  const to = { left: x, top: y, width: endX - x, height: endY - y }
  const image = await opened(file)
  const whole = { left: 0, top: 0, width: image.naturalWidth || 600, height: image.naturalHeight || 600 }
  const from = covers ? cropped(whole, to) : whole
  const shapes = file.type === 'image/svg+xml' ? await fromFile(await file.text(), whole) : null
  if (!shapes) return { image, from, to, flat: true }
  const by = to.width / from.width
  return shapes.map((shape) => moveShape(shape, ([px, py]) => [x + (px - from.left) * by, y + (py - from.top) * (to.height / from.height)], by))
}

/** The part of a picture that you see when it fills a box of another shape. */
export function cropped(whole: Box, box: Box): Box {
  const by = Math.min(whole.width / box.width, whole.height / box.height)
  const [width, height] = [box.width * by, box.height * by]
  return { left: (whole.width - width) / 2, top: (whole.height - height) / 2, width, height }
}

async function opened(file: Blob): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = URL.createObjectURL(file)
  await image.decode()
  return image
}

// --- Drawings that are shapes already ---

const DRAWN = 'path, rect, circle, ellipse, line, polyline, polygon'
const HIDDEN = 'defs, mask, clipPath, symbol, pattern, marker'

/** The shapes of a drawing on the page, in screen pixels. */
function readSvg(svg: SVGSVGElement): Shape[] {
  const at = svg.getBoundingClientRect()
  const own = svg.width.baseVal.value
  const zoom = own > 0 ? at.width / own : 1
  return [...svg.querySelectorAll<SVGGeometryElement>(DRAWN)].flatMap((element) => {
    if (element.closest(HIDDEN)) return []
    const look = getComputedStyle(element)
    if (look.display === 'none' || look.visibility === 'hidden') return []
    const lines = readPath(pathOf(element))
    const matrix = element.getCTM()
    if (lines.length === 0 || !matrix) return []
    const move = ([x, y]: Point): Point => [
      at.left + (matrix.a * x + matrix.c * y + matrix.e) * zoom,
      at.top + (matrix.b * x + matrix.d * y + matrix.f) * zoom,
    ]
    const grow = Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c)) * zoom
    const fill = paintOf(look.fill, svg, element)
    const stroke = paintOf(look.stroke, svg, element)
    const width = parseFloat(look.strokeWidth) || 0
    const seam = stroke !== null && width < 1 && look.stroke === look.fill
    const see = parseFloat(look.opacity) * alphaOf(fill === null ? look.stroke : look.fill) * (parseFloat(look.fillOpacity) || 1)
    const line = seam || width === 0 ? null : typeof stroke === 'string' ? stroke : (stroke?.stops[0].color ?? null)
    if (see < 0.02 || (fill === null && line === null)) return []
    const shape: Shape = {
      id: newId(),
      lines: fill === null ? lines : lines.map((one) => ({ ...one, closed: one.closed || line === null })),
      fill,
      stroke: line,
      width: line ? width : 0,
      ...(seam && { seam: width }),
      ...(look.fillRule === 'evenodd' && { evenodd: true }),
      ...(see < 0.98 && { opacity: see }),
    }
    return loosen(moveShape(shape, move, grow))
  })
}

function pathOf(element: SVGGeometryElement): string {
  const say = (name: string) => Number.parseFloat(element.getAttribute(name) ?? '') || 0
  const oval = (x: number, y: number, rx: number, ry: number) =>
    rx > 0 && ry > 0 ? `M${x - rx} ${y}a${rx} ${ry} 0 0 1 ${2 * rx} 0a${rx} ${ry} 0 0 1 ${-2 * rx} 0Z` : ''
  switch (element.localName) {
    case 'path':
      return element.getAttribute('d') ?? ''
    case 'circle':
      return oval(say('cx'), say('cy'), say('r'), say('r'))
    case 'ellipse':
      return oval(say('cx'), say('cy'), say('rx'), say('ry'))
    case 'line':
      return `M${say('x1')} ${say('y1')}L${say('x2')} ${say('y2')}`
    case 'rect': {
      const [x, y, width, height] = [say('x'), say('y'), ...sizeOf(element)]
      const rx = Math.min(say('rx') || say('ry'), width / 2)
      const ry = Math.min(say('ry') || say('rx'), height / 2)
      if (!(width > 0 && height > 0)) return ''
      if (!rx || !ry) return `M${x} ${y}h${width}v${height}h${-width}Z`
      const corner = (dx: number, dy: number) => `a${rx} ${ry} 0 0 1 ${dx} ${dy}`
      return (
        `M${x + rx} ${y}h${width - 2 * rx}${corner(rx, ry)}v${height - 2 * ry}${corner(-rx, ry)}` +
        `h${2 * rx - width}${corner(-rx, -ry)}v${2 * ry - height}${corner(rx, -ry)}Z`
      )
    }
    default: {
      const points = (element.getAttribute('points') ?? '').match(/-?[\d.]+(?:e-?\d+)?/gi) ?? []
      return points.length < 4 ? '' : `M${points.join(' ')}${element.localName === 'polygon' ? 'Z' : ''}`
    }
  }
}

/** A size can also be a share of the whole drawing. */
const sizeOf = (element: SVGGeometryElement) => {
  const { width, height } = element as SVGRectElement
  return [width.baseVal.value, height.baseVal.value]
}

const alphaOf = (color: string) => Number(/^rgba\(.*,\s*([\d.]+)\)$/.exec(color)?.[1] ?? 1)

/** Colors come as "rgb(1, 2, 3)". The color picker only knows hex. */
export function toHex(color: string): string {
  const [r, g, b] = (color.match(/[\d.]+/g) ?? []).map(Number)
  if (!color.startsWith('rgb') || b === undefined) return color
  return `#${[r, g, b].map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`
}
const plain = (shape: Shape): Shape => ({
  ...shape,
  fill: typeof shape.fill === 'string' ? toHex(shape.fill) : shape.fill,
  stroke: shape.stroke && toHex(shape.stroke),
})

function paintOf(color: string, svg: SVGSVGElement, element: SVGGeometryElement): Paint | null {
  if (!color || color === 'none' || color === 'transparent' || alphaOf(color) === 0) return null
  const id = /url\(["']?#([^"')]+)/.exec(color)?.[1]
  if (!id) return toHex(color)
  const slope = svg.querySelector(`[id="${CSS.escape(id)}"]`)
  if (!slope) return null
  const from = slope.getAttribute('href')?.slice(1) ?? slope.getAttribute('xlink:href')?.slice(1)
  const stops = [...((from && svg.querySelector(`[id="${CSS.escape(from)}"]`)) || slope).querySelectorAll('stop')].map((stop) => ({
    at: Math.max(0, Math.min(1, (stop as SVGStopElement).offset.baseVal)),
    color: toHex(getComputedStyle(stop).stopColor),
  }))
  if (stops.length === 0) return null
  if (!(slope instanceof SVGLinearGradientElement)) return stops[Math.floor(stops.length / 2)].color
  const share = (name: string, usual: number) => {
    const value = slope.getAttribute(name)
    return value === null ? usual : parseFloat(value) / (value.endsWith('%') ? 100 : 1)
  }
  const ends: [Point, Point] = [[share('x1', 0), share('y1', 0)], [share('x2', 1), share('y2', 0)]]
  const matrix = slope.gradientTransform.baseVal.consolidate()?.matrix
  const box = slope.getAttribute('gradientUnits') === 'userSpaceOnUse' ? null : element.getBBox()
  const [a, b] = ends.map(([x, y]): Point => {
    const [tx, ty] = matrix ? [matrix.a * x + matrix.c * y + matrix.e, matrix.b * x + matrix.d * y + matrix.f] : [x, y]
    return box ? [box.x + tx * box.width, box.y + ty * box.height] : [tx, ty]
  })
  return { from: a, to: b, stops }
}

const KNOWN = new Set(['svg', 'g', 'defs', 'style', 'title', 'desc', 'metadata', 'lineargradient', 'radialgradient', 'stop', ...DRAWN.split(', ')])
const MARKS = /^(id|class|style|d|points|transform|gradient(units|transform)|offset|x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|fx|fy|width|height|viewbox|preserveaspectratio|href|opacity|display|visibility|(fill|stroke|stop)(-\w+)*)$/i

/**
 * The shapes in an SVG file, in its own pixels. Null when it holds more than shapes, such as words or a picture.
 * Only parts that draw something are taken over, because a file from elsewhere can also hold a script.
 */
async function fromFile(text: string, size: Box): Promise<Shape[] | null> {
  const file = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement
  if (file.localName !== 'svg') return null
  let odd = false
  const copy = (from: Element): Element | null => {
    const name = from.localName
    if (!KNOWN.has(name.toLowerCase())) {
      if (!name.includes('namedview') && !/^clippath$/i.test(name)) odd = true
      return null
    }
    const to = document.createElementNS('http://www.w3.org/2000/svg', name)
    for (const { localName, value } of from.attributes) {
      if (MARKS.test(localName) && !/url\(\s*["']?(?!#)/i.test(value)) to.setAttribute(localName, value)
    }
    if (name === 'style') to.textContent = from.textContent!.replace(/@import[^;]*;?|url\(\s*["']?(?!#)[^)]*\)/gi, '')
    else for (const child of from.children) to.append(...[copy(child)].filter((one) => one !== null))
    if (from.hasAttribute('filter') || from.hasAttribute('mask')) odd = true
    return to
  }
  const svg = copy(file) as SVGSVGElement
  if (odd) return null
  svg.setAttribute('width', String(size.width))
  svg.setAttribute('height', String(size.height))
  if (!svg.hasAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${size.width} ${size.height}`)
  const host = document.createElement('div')
  host.style.cssText = 'position: fixed; top: 0; left: 0; visibility: visible; opacity: 0; pointer-events: none'
  host.attachShadow({ mode: 'open' }).append(svg) // its styles are not for the app
  document.body.append(host)
  try {
    const { left, top } = svg.getBoundingClientRect()
    const shapes = readSvg(svg).map((shape) => moveShape(shape, ([x, y]) => [x - left, y - top]))
    return shapes.length > 0 ? shapes : null
  } finally {
    host.remove()
  }
}

// --- Pictures ---

/** The lines of a logo or a flat picture, as clean as they can be. Null for a photo. */
async function traceClean(source: Source): Promise<Shape[] | null> {
  if (!source.flat) return null
  const { width, height } = source.from
  const blown = Math.min(BLOWN, LARGE / Math.max(width, height))
  const large = { ...pixelsOf(source, blown), blown }
  const answer = await ask({ large, small: { ...large, data: new Uint8ClampedArray(0) }, detail: 'simple' })
  return answer && placed(answer, source)
}

export async function traceAgain(source: Source, detail: Detail): Promise<Shape[]> {
  if (detail === 'simple') {
    const clean = await traceClean(source)
    if (clean) return clean
  }
  const { width, height } = source.from
  const small = pixelsOf(source, Math.min(BLOWN, SIZES[detail] / Math.max(width, height)))
  const answer = await ask({ large: null, small, detail })
  return placed(answer!, source)
}

const placed = ({ shapes, width, height }: NonNullable<Answer>, { to }: Source) =>
  shapes.map((shape) => moveShape(shape, ([x, y]) => [to.left + (x / width) * to.width, to.top + (y / height) * to.height], to.width / width))

function pixelsOf({ image, from, crisp }: Source, by: number): Pixels {
  const [width, height] = [from.width, from.height].map((side) => Math.max(1, Math.round(side * by)))
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const pen = canvas.getContext('2d', { willReadFrequently: true })!
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(image, from.left, from.top, from.width, from.height, 0, 0, width, height)
  const { data } = pen.getImageData(0, 0, width, height)
  // Shadows go, but the soft pixels right at the edge say where that edge is.
  if (crisp) for (let at = 3; at < data.length; at += 4) data[at] = (data[at] - 110) * 3
  return { data, width, height }
}

function ask(question: Ask): Promise<Answer> {
  const worker = new Worker(new URL('../shape/shapes.worker.ts', import.meta.url), { type: 'module' })
  return new Promise<Answer>((done, fail) => {
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      if (data && data.shapes.length === 0) fail(new Error('There is nothing on this picture'))
      else done(data)
    }
    worker.onerror = () => fail(new Error('Could not trace this picture'))
    setTimeout(() => fail(new Error('This takes too long')), PATIENCE)
    worker.postMessage(question, [...new Set([question.large?.data.buffer, question.small.data.buffer])].filter((one) => one !== undefined))
  }).finally(() => worker.terminate())
}

