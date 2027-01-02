import { createStore, delMany, set, values } from 'idb-keyval'
import { useSyncExternalStore } from 'react'
import { cssNameOf } from './fonts'
import { unzip } from './unzip'

/** Fonts you add yourself. Like your pictures, they stay on this device, and go to your account if you have one. */
const store = () => (opened ??= createStore('doodle2code-fonts', 'fonts'))
let opened: ReturnType<typeof createStore> | undefined

const FONT_FILE = /\.(ttf|otf|woff2?)$/i
const ZIP = /\.zip$/i
export const FONT_FILES = '.ttf,.otf,.woff,.woff2,.zip'
const LARGEST = 25_000_000 // bytes; fonts with thousands of Chinese letters come close

type Cut = { family: string; weight: string; italic: boolean } // one font often comes as a file for each
export type Kept = Cut & { bytes: ArrayBuffer }

const WEIGHTS: [RegExp, string][] = [
  [/(extra|ultra)[ _-]?light$/i, '200'],
  [/(semi|demi)[ _-]?bold$/i, '600'],
  [/(extra|ultra)[ _-]?bold$/i, '800'],
  [/(thin|hairline)$/i, '100'],
  [/light$/i, '300'],
  [/(regular|normal)$/i, '400'],
  [/medium$/i, '500'],
  [/bold$/i, '700'],
  [/(black|heavy)$/i, '900'],
]
const ANY_WEIGHT = '100 900'

/** "Open_Sans-BoldItalic.ttf" is the bold, slanted part of Open Sans. */
export function readFileName(path: string): Cut {
  const file = path.split('/').pop()!.replace(/\.\w+$/, '').replace(/ ?\(\d+\)$/, '')
  const variable = /variable|\[.*\]|[_-]VF\b/i.test(file)
  const plain = file.replace(/[ _-]*(variable(font)?.*|\[.*\]|VF)$/i, '')
  // How it looks is said after a dash, a space, or a capital letter: BoldItalic, not Kobold.
  const [, start, end = ''] = /^(.+?)[ _-]+((?:[a-z]+[ _-]?)+)$/i.exec(plain) ?? [undefined, plain]
  let rest = start
  let style = end
  let italic = false
  let weight = '400'
  const slanted = style.replace(/[ _-]*(italic|oblique)$/i, '')
  if (slanted !== style) {
    italic = true
    style = slanted
  }
  for (const [words, value] of WEIGHTS) {
    const at = style.search(words)
    if (at < 0 || !(at === 0 || /[ _-]/.test(style[at - 1]) || /[A-Z]/.test(style[at]))) continue
    weight = value
    style = style.slice(0, at)
    break
  }
  if (style) rest += ` ${style}` // the rest was part of its name after all
  const family = rest.replace(/["\\]/g, '').replace(/[ _-]+/g, ' ').trim()
  return { family: family || 'My font', weight: variable ? ANY_WEIGHT : weight, italic }
}

/** A zip can hold dozens of weights. A variable font has them all; else regular and bold are what the buttons use. */
export function worthKeeping<T extends Cut>(cuts: T[]): T[] {
  const variable = cuts.filter((cut) => cut.weight === ANY_WEIGHT)
  if (variable.length > 0) return variable
  const usual = cuts.filter((cut) => cut.weight === '400' || cut.weight === '700')
  return usual.length > 0 ? usual : cuts
}

let families: string[] = []
const watchers = new Set<() => void>()
const faces = new Map<string, FontFace>()

const keyOf = ({ family, weight, italic }: Cut) => `${family}|${weight}|${italic ? 'italic' : 'normal'}`

const widths = new Map<string, number>()
/** How big a heading can be in this font, so that it takes as much room as in the font of the app. */
export const widthOfOwn = (family: string) => widths.get(family) ?? 1

const SENTENCE = 'One clear line about what you do 24/7'
function roomFor(family: string): number {
  const pen = document.createElement('canvas').getContext('2d')!
  const wide = (font: string) => {
    pen.font = font
    return pen.measureText(SENTENCE).width
  }
  const share = wide(`700 100px 'Hanken Grotesk Variable', sans-serif`) / wide(`100px ${cssNameOf(family)}`)
  return Math.round(Math.min(1.2, Math.max(0.5, share)) * 100) / 100
}

/** Fails if the browser cannot read it as a font. */
async function show(font: Kept) {
  const face = new FontFace(cssNameOf(font.family), font.bytes, {
    weight: font.weight,
    style: font.italic ? 'italic' : 'normal',
  })
  await face.load()
  const old = faces.get(keyOf(font))
  if (old) document.fonts.delete(old)
  document.fonts.add(face)
  faces.set(keyOf(font), face)
  if (!families.includes(font.family)) widths.set(font.family, roomFor(font.family))
  if (!families.includes(font.family)) families = [...families, font.family].sort((a, b) => a.localeCompare(b))
}

const tell = () => watchers.forEach((watcher) => watcher())

let starting: Promise<void> | undefined
/** Gets the fonts from last time ready. */
export function openOwnFonts() {
  return (starting ??= readKept().then(async (kept) => {
    await Promise.allSettled(kept.map(show))
    tell()
  }))
}

/** For a guest: fonts are there while the page is open, and none from this device are shown. */
export function fontsAsGuest() {
  guest = true
}
let guest = false

// With storage turned off, even asking for it throws. That must not take the app down.
async function readKept(): Promise<Kept[]> {
  if (guest) return []
  try {
    return await values<Kept>(store())
  } catch {
    return []
  }
}

/** Every file of your fonts that is stored here. */
export const keptFonts = async () => (await readKept()).map((font) => ({ ...font, key: keyOf(font) }))

/** One that belongs to a website you only look at. It is not kept here. */
export const visitFont = (font: Kept) => show(font).then(tell, () => {})

/** One that comes from another device. */
export async function keepFont(font: Kept): Promise<boolean> {
  try {
    await show(font)
  } catch {
    return false
  }
  tell()
  return keep(font)
}

/** One that you took away on another device. */
export async function dropFont(key: string) {
  const [family] = key.split('|')
  const face = faces.get(key)
  if (face) document.fonts.delete(face)
  faces.delete(key)
  if (![...faces.keys()].some((other) => other.startsWith(`${family}|`))) {
    families = families.filter((name) => name !== family)
  }
  tell()
  await delMany([key], store()).catch(() => {})
}

/** Tells when you added or took away a font here. */
export function onFontsChange(watcher: () => void) {
  changes.add(watcher)
  return () => void changes.delete(watcher)
}
const changes = new Set<() => void>()

async function keep(font: Kept): Promise<boolean> {
  if (guest) return true // a guest knows nothing is kept, so there is no need to warn
  try {
    await set(keyOf(font), font, store())
    return true
  } catch {
    return false
  }
}

/** The fonts of your own that are ready to use. */
export const ownFamilies = () => families

export function useOwnFonts() {
  return useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher)
      return () => watchers.delete(watcher)
    },
    () => families,
  )
}

async function fontsIn(file: File): Promise<Kept[]> {
  if (file.size > LARGEST * 4) return []
  const bytes = await file.arrayBuffer()
  if (!ZIP.test(file.name)) return [{ ...readFileName(file.name), bytes }]
  const inside = unzip(bytes)
    .filter(({ name, size }) => FONT_FILE.test(name) && !/(^|\/)(__MACOSX|\.)/.test(name) && size <= LARGEST)
    .map((entry) => ({ ...readFileName(entry.name), entry }))
  return Promise.all(
    worthKeeping(inside).map(async ({ entry, ...cut }) => ({ ...cut, bytes: await entry.read() })),
  )
}

/** Adds font files, or zips with fonts in them. Says which fonts came out, and whether they will still be here next time. */
export async function addFonts(files: File[]): Promise<{ added: string[]; saved: boolean }> {
  const added = new Set<string>()
  let saved = true
  for (const file of files) {
    for (const font of await fontsIn(file).catch(() => [])) {
      try {
        await show(font)
      } catch {
        continue // not a font after all
      }
      added.add(font.family)
      saved = (await keep(font)) && saved
    }
  }
  tell()
  changes.forEach((watcher) => watcher())
  return { added: [...added], saved }
}

export async function removeFont(family: string) {
  const keys = [...faces.keys()].filter((key) => key.startsWith(`${family}|`))
  for (const key of keys) {
    document.fonts.delete(faces.get(key)!)
    faces.delete(key)
  }
  families = families.filter((name) => name !== family)
  tell()
  try {
    if (!guest) await delMany(keys, store()) // a guest's were never kept, and the same name here may be someone else's
  } catch {
    // Nothing was kept, so there is nothing to take out.
  }
  changes.forEach((watcher) => watcher())
}
