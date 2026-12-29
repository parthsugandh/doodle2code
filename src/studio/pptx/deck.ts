import { unzip } from '../unzip'
import { change, fromHex, fromHsl, type Rgb } from './colors'

/** Finding your way in a PowerPoint file: a zip with a page of XML for each slide, and more for what they share. */

/** The first child with this name, and then the first in there, and so on. */
export function kid(from: Element | null | undefined, ...names: string[]): Element | null {
  let at: Element | null = from ?? null
  for (const name of names) at = [...(at?.children ?? [])].find((el) => el.localName === name) ?? null
  return at
}
export const kids = (from: Element | null | undefined, name?: string) =>
  [...(from?.children ?? [])].filter((el) => !name || el.localName === name)

export function amount(el: Element | null | undefined, name: string): number | undefined {
  const text = el?.getAttribute(name)
  if (!text) return undefined
  // Some files say 50%, others 50000.
  const number = text.endsWith('%') ? parseFloat(text) * 1000 : Number(text)
  return Number.isFinite(number) ? number : undefined
}
export const isOn = (el: Element | null | undefined, name: string) => /^(1|true|on)$/.test(el?.getAttribute(name) ?? '')
export const isOff = (el: Element | null | undefined, name: string) => /^(0|false|off)$/.test(el?.getAttribute(name) ?? '')

/** The attributes that point to another file, such as r:embed. */
const pointer = (el: Element | null, name: string) =>
  [...(el?.attributes ?? [])].find((a) => a.localName === name && a.prefix)?.value

/** One of the files in it, with the files that it points to. */
export type Part = {
  root: Element
  find: (el: Element | null, name: string) => string | undefined // the path of what an element points to
  byKind: (kind: string) => string | undefined
  byId: (id: string) => string | undefined
}

export class OldPowerPoint extends Error {
  name = 'OldPowerPoint'
}
export class LockedPowerPoint extends Error {
  name = 'LockedPowerPoint'
}

const LARGEST_TEXT = 40_000_000 // bytes
const LARGEST_PICTURE = 80_000_000
const PICTURES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  bmp: 'image/bmp',
  webp: 'image/webp',
  svg: 'image/svg+xml',
}

export class Deck {
  #files: Map<string, ReturnType<typeof unzip>[number]>
  #parts = new Map<string, Promise<Part>>()
  #pictures = new Map<string, Promise<HTMLImageElement | null>>()

  constructor(bytes: ArrayBuffer, name: string) {
    // An older file, and also one with a password, is not a zip.
    if (new DataView(bytes).getUint32(0) === 0xd0cf11e0) {
      throw /\.p\w+x$/i.test(name) ? new LockedPowerPoint() : new OldPowerPoint()
    }
    this.#files = new Map(unzip(bytes).map((entry) => [entry.name.replace(/^\//, ''), entry]))
  }

  async #xml(path: string): Promise<Element | null> {
    const file = this.#files.get(path)
    if (!file || file.size > LARGEST_TEXT) return null
    const page = new DOMParser().parseFromString(new TextDecoder().decode(await file.read()), 'application/xml')
    return page.querySelector('parsererror') ? null : page.documentElement
  }

  part(path: string): Promise<Part> {
    let part = this.#parts.get(path)
    if (!part) this.#parts.set(path, (part = this.#open(path)))
    return part
  }

  async #open(path: string): Promise<Part> {
    const [, folder, file] = /^(.*\/)?([^/]*)$/.exec(path)!
    const root = await this.#xml(path)
    if (!root) throw new Error(`No ${file}`)
    const links = kids(await this.#xml(`${folder ?? ''}_rels/${file}.rels`), 'Relationship')
      .filter((link) => link.getAttribute('TargetMode') !== 'External')
      .map((link) => ({
        id: link.getAttribute('Id'),
        kind: link.getAttribute('Type')?.split('/').pop(),
        // The address is only used to work out things like "../media".
        path: decodeURIComponent(new URL(link.getAttribute('Target') ?? '', `file:///${path}`).pathname.slice(1)),
      }))
    const byId = (id: string) => links.find((link) => link.id === id)?.path
    return {
      root,
      byId,
      find: (el, name) => byId(pointer(el, name) ?? ''),
      byKind: (kind) => links.find((link) => link.kind === kind)?.path,
    }
  }

  /** Where the presentation itself is. */
  async main(): Promise<Part> {
    const path = kids(await this.#xml('_rels/.rels'), 'Relationship')
      .find((link) => link.getAttribute('Type')?.endsWith('/officeDocument'))
      ?.getAttribute('Target')
    return this.part(path?.replace(/^\//, '') ?? 'ppt/presentation.xml')
  }

  /** A picture that the browser can show, or null for another kind. */
  picture(path: string): Promise<HTMLImageElement | null> {
    let picture = this.#pictures.get(path)
    if (!picture) this.#pictures.set(path, (picture = this.#load(path).catch(() => null)))
    return picture
  }

  async #load(path: string) {
    const [file, type] = [this.#files.get(path), PICTURES[path.split('.').pop()!.toLowerCase()]]
    if (!file || !type || file.size > LARGEST_PICTURE) return null
    const image = new Image()
    image.src = URL.createObjectURL(new Blob([await file.read()], { type }))
    await image.decode()
    return image
  }

  /** Gives the memory of the pictures back. */
  async close() {
    for (const picture of this.#pictures.values()) {
      const image = await picture
      if (image) URL.revokeObjectURL(image.src)
    }
    this.#pictures.clear()
  }
}

/** The colors of a slide by name, and the color that a style leaves open. */
export type Palette = { theme: Map<string, Rgb>; names: Map<string, string>; open?: Rgb }

export function paletteOf(theme: Element | null, map: Element | null): Palette {
  const colors = new Map<string, Rgb>()
  const none = { theme: colors, names: new Map<string, string>() }
  for (const el of kids(kid(theme, 'themeElements', 'clrScheme'))) {
    const color = colorIn(el, none)
    if (color) colors.set(el.localName, color)
  }
  const names = new Map([...(map?.attributes ?? [])].map((a) => [a.localName, a.value]))
  for (const [name, usual] of [['bg1', 'lt1'], ['tx1', 'dk1'], ['bg2', 'lt2'], ['tx2', 'dk2']]) {
    if (!names.has(name)) names.set(name, usual)
  }
  return { theme: colors, names }
}

/** The color inside an element, whichever way it is written. */
export function colorIn(el: Element | null | undefined, palette: Palette): Rgb | undefined {
  const said = kids(el).find((k) => k.localName.endsWith('Clr'))
  if (!said) return undefined
  const value = said.getAttribute('val') ?? ''
  let color: Rgb | undefined
  if (said.localName === 'srgbClr') color = fromHex(value)
  else if (said.localName === 'sysClr') color = fromHex(said.getAttribute('lastClr') ?? (value === 'window' ? 'FFFFFF' : '000000'))
  else if (said.localName === 'schemeClr') {
    color = value === 'phClr' ? palette.open : palette.theme.get(palette.names.get(value) ?? value)
  } else if (said.localName === 'prstClr') color = named(value)
  else if (said.localName === 'scrgbClr') {
    const [r, g, b] = ['r', 'g', 'b'].map((c) => (amount(said, c) ?? 0) / 100_000)
    color = { r, g, b, a: 1 }
  } else if (said.localName === 'hslClr') {
    const [s, l] = ['sat', 'lum'].map((c) => (amount(said, c) ?? 0) / 100_000)
    color = fromHsl((amount(said, 'hue') ?? 0) / 21_600_000, s, l)
  }
  if (!color) return undefined
  return kids(said).reduce<Rgb>((c, step) => {
    const share = (amount(step, 'val') ?? 0) / (step.localName === 'hueOff' ? 21_600_000 : 100_000)
    return change(c, [step.localName, share])
  }, color)
}

let pen: CanvasRenderingContext2D | null | undefined

/** PowerPoint says "dkBlue" where the web says "darkblue". */
function named(name: string): Rgb {
  pen ??= document.createElement('canvas').getContext('2d')
  pen!.fillStyle = '#000000'
  pen!.fillStyle = name.replace(/^dk/, 'dark').replace(/^lt/, 'light').replace(/^med/, 'medium')
  return fromHex(String(pen!.fillStyle).slice(1))
}
