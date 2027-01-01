import type { CSSProperties } from 'react'
import { boundsOf } from '../shape/geometry'
import { markPicture, type Brand } from './brand'
import { keepNew, pictureFile } from './pictures'
import { PAGE_WIDTH, type Site, type Slide } from './site'
import { boxAround, copyThing, createContent, kindOf, placeOf, type Thing } from './things'

/** Your own logo, instead of ours, on the finished website. */
export type OwnLogo = {
  file: string // one of your pictures
  width: number
  height: number
  light?: boolean // so light that it needs something dark behind it
  drawn?: Thing[] // what it was made of on your slide, so that you can still change it
}

const LARGEST = 720 // px; sharp, also three times as large as it is shown
const SEEN = 12 // from 0 to 255: less than this and nobody sees it
const LIGHT = 200 // from 0 to 255

/** A logo that is ready, but not kept yet. */
export type CutLogo = { blob: Blob } & Pick<OwnLogo, 'width' | 'height' | 'light'>

/** Gets a logo ready: not larger than needed, and without the empty room around it. Fails if it is not a picture. */
export async function cutLogo(from: Blob): Promise<CutLogo> {
  const address = URL.createObjectURL(from)
  try {
    const image = new Image()
    image.src = address
    await image.decode()
    // Some drawings have no size of their own.
    const [width, height] = [image.naturalWidth || 600, image.naturalHeight || 600]
    const vector = from.type === 'image/svg+xml'
    const scale = Math.min(vector ? Infinity : 1, LARGEST / Math.max(width, height))
    const whole = canvasOf(Math.round(width * scale), Math.round(height * scale))
    whole.pen.drawImage(image, 0, 0, whole.canvas.width, whole.canvas.height)
    const { data } = whole.pen.getImageData(0, 0, whole.canvas.width, whole.canvas.height)
    const seen = lookAt(data, whole.canvas.width)
    if (!seen) throw new Error('There is nothing on this picture')
    const light = seen.clear && seen.light && { light: true }
    const shapes = vector && trimmed(await from.text(), seen, whole.canvas)
    if (shapes) return { blob: shapes, width: seen.width, height: seen.height, ...light }
    const cut = canvasOf(seen.width, seen.height)
    cut.pen.drawImage(whole.canvas, -seen.left, -seen.top)
    // A photo without see-through parts is a much smaller file this way.
    const blob = await fileOf(cut.canvas, seen.clear ? 'image/png' : 'image/jpeg')
    return { blob, width: seen.width, height: seen.height, ...light }
  } finally {
    URL.revokeObjectURL(address)
  }
}

type Part = { left: number; top: number; width: number; height: number }

/** An SVG stays an SVG, that only shows the part with something on it. null for one without a clear size. */
function trimmed(text: string, seen: Part, whole: { width: number; height: number }): Blob | null {
  const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement
  if (svg.nodeName !== 'svg') return null
  const own = svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number)
  const [left, top, width, height] = own ?? [0, 0, ...['width', 'height'].map((side) => parseFloat(svg.getAttribute(side) ?? ''))]
  const scale = width / whole.width
  // Stretched, or with room at the sides: then it is not clear what is where.
  if (!(scale > 0) || Math.abs(height / whole.height / scale - 1) > 0.02) return null
  const part = [left + seen.left * scale, top + seen.top * scale, seen.width * scale, seen.height * scale]
  svg.setAttribute('viewBox', part.map((value) => Math.round(value * 1000) / 1000).join(' '))
  svg.setAttribute('width', String(seen.width))
  svg.setAttribute('height', String(seen.height))
  return new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
}

/** Keeps it with your pictures. */
export async function keepLogo({ blob, ...cut }: CutLogo, drawn?: Thing[]): Promise<{ logo: OwnLogo; saved: boolean }> {
  const { file, saved } = await keepNew(blob, cut.width, cut.height)
  return { logo: { file, ...cut, ...(drawn && { drawn }) }, saved }
}

/** A logo from what is on your slide. */
export async function logoFrom(things: Thing[]): Promise<CutLogo> {
  const [{ content }] = things
  if (things.length === 1 && content?.type === 'picture') {
    const file = await pictureFile(content.file) // sharper than drawing it again
    if (!file) throw new Error('This picture is not here')
    return cutLogo(file)
  }
  const { drawThings } = await import('../code/picture')
  return cutLogo(await drawThings(things.map(asDrawn)))
}

/** A shape that only looks like a button gets words of its own. On a logo nobody asked for those. */
export const asDrawn = (thing: Thing): Thing => (thing.kind === null && kindOf(thing) === 'button' ? { ...thing, kind: 'icon' } : thing)

export const SHEET = 'logo'

/** The sheet you make your logo on. It is no part of your website, so nothing on it ever shows there. */
export const sheetFor = (dark: boolean): Slide => ({
  id: SHEET,
  name: 'Your logo',
  ground: 'empty',
  height: 600,
  starts: true,
  // Something white can only be seen on something dark.
  ...(dark && { design: { palette: '#ffffff #14161c', style: 'modern', art: 'plain' } }),
})

/** The website without what is still on that sheet. */
export function offSheet(site: Site): Site {
  const things = site.things.filter((t) => t.slide !== SHEET)
  return things.length === site.things.length ? site : { ...site, things }
}

const ROOM = { width: 680, height: 440 } // page units that your logo gets on the sheet

/** The parts your logo was made of, large and in the middle of the sheet. Without parts it is a picture. */
export function onSheet({ file, width, height, drawn }: OwnLogo): Thing[] {
  const parts = drawn ?? [createContent({ type: 'picture', file, about: '', behind: false, width, height }, SHEET, [0, 0])]
  const own = parts.map((t) => copyThing(t, SHEET))
  if (parts.every((t) => t.slide === SHEET) && drawn) return own // where you left them
  const box = boxAround(own)
  const by = Math.min(ROOM.width / box.width, ROOM.height / box.height)
  const [left, top] = [(PAGE_WIDTH - box.width * by) / 2, (sheetFor(false).height - box.height * by) / 2]
  return own.map((t) => ({ ...t, x: left + (t.x - box.left) * by, y: top + (t.y - box.top) * by, scale: t.scale * by }))
}

const NEXT_TO = 40 // page units; letters of one logo are closer together than this

/** Everything that seems to belong to one logo: what you chose, what is next to that, and so on. In the order it lies on the slide. */
export function around(chosen: Thing, things: Thing[]): Thing[] {
  const found = new Set([chosen])
  const rest = things.filter((t) => t !== chosen && !isBackground(t))
  for (const one of found) {
    for (const other of rest) if (!found.has(other) && isNextTo(one, other)) found.add(other)
  }
  return things.filter((t) => found.has(t))
}

const isBackground = (thing: Thing) => kindOf(thing) === 'box'

function isNextTo(a: Thing, b: Thing) {
  const [one, other, both] = [placeOf(a), placeOf(b), boxAround([a, b])]
  return both.width - one.width - other.width < NEXT_TO && both.height - one.height - other.height < NEXT_TO
}

/** Where the picture is, whether you can see through parts of it, and whether the rest is light. */
export function lookAt(data: Uint8ClampedArray, across: number) {
  const seen: [x: number, y: number][] = []
  let clear = false
  let light = 0
  let weight = 0
  const down = data.length / 4 / across
  for (let y = 0; y < down; y++) {
    let first = -1
    let last = -1
    for (let x = 0; x < across; x++) {
      const at = (y * across + x) * 4
      const alpha = data[at + 3]
      if (alpha < 250) clear = true
      if (alpha < SEEN) continue
      if (first < 0) first = x
      last = x
      light += alpha * (0.299 * data[at] + 0.587 * data[at + 1] + 0.114 * data[at + 2])
      weight += alpha
    }
    if (first >= 0) seen.push([first, y], [last, y])
  }
  if (seen.length === 0) return null
  const { left, top, right, bottom } = boundsOf(seen)
  return { left, top, width: right - left + 1, height: bottom - top + 1, clear, light: light / weight > LIGHT }
}

/** For studio.css, which says how big it can be. */
export const shapeOf = (logo: OwnLogo) => ({ '--logo-shape': logo.width / logo.height }) as CSSProperties

const ICON = 180 // px, the size an iPhone and iPad ask for

/** Puts the logo on the tab, and on the Home Screen of whoever adds your website to it. */
export async function putOnTab({ logo, mark }: Brand) {
  const light = logo?.light
  const blob = logo ? await pictureFile(logo.file) : new Blob([markPicture(mark)], { type: 'image/svg+xml' })
  if (!blob) return
  const address = URL.createObjectURL(blob)
  // Not every browser can turn an SVG into a bitmap in another way.
  const image = Object.assign(new Image(), { src: address })
  await image.decode().finally(() => URL.revokeObjectURL(address))
  const draw = (room: number, corner: number, back?: string) => {
    const { canvas, pen } = canvasOf(ICON, ICON)
    if (back) {
      pen.fillStyle = back
      pen.beginPath()
      pen.roundRect(0, 0, ICON, ICON, corner)
      pen.fill()
    }
    const scale = (ICON - 2 * room) / Math.max(image.width, image.height)
    const [width, height] = [image.width * scale, image.height * scale]
    pen.drawImage(image, (ICON - width) / 2, (ICON - height) / 2, width, height)
    return canvas.toDataURL('image/png')
  }
  // Tabs are light or dark, so a logo with see-through parts brings something to lie on.
  const back = light ? '#14161c' : '#fff'
  put('icon', blob.type === 'image/jpeg' ? draw(0, 0) : draw(16, 40, back))
  put('apple-touch-icon', draw(24, 0, back)) // that one gets its round corners from the device
}

/** A new element, because some browsers do not notice when the address of the old one changes. */
function put(rel: string, href: string) {
  document.head.querySelectorAll(`link[rel='${rel}']`).forEach((old) => old.remove())
  document.head.append(Object.assign(document.createElement('link'), { rel, href, type: 'image/png' }))
}

function canvasOf(width: number, height: number) {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, width), height: Math.max(1, height) })
  return { canvas, pen: canvas.getContext('2d')! }
}

const fileOf = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not redraw this logo'))), type, 0.9),
  )
