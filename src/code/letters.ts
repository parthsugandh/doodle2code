import type { Entry } from '../studio/zip'
import { cssNameOf, FONTS } from '../studio/fonts'
import { keptFonts } from '../studio/ownFonts'
import { namer, slug } from './names'
import { rule } from './print'

/** How a font is used somewhere on the website, and by which letters. */
export type Used = { family: string; weight: number; italic: boolean; text: string }

/** What styles.css calls a font: without the word that only says how its file works. */
export const plainName = (family: string) => family.replace(/ Variable$/, '')

export type Face = { family: string; weight: string; italic: boolean; range: string; get: () => Promise<Uint8Array<ArrayBuffer>>; kind: string }

const FORMATS: Record<string, string> = { woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' }

/** What kind of font file this is, by its first four letters. */
export function kindOfFont(bytes: ArrayBuffer): string {
  const start = new TextDecoder().decode(bytes.slice(0, 4))
  return start === 'wOF2' ? 'woff2' : start === 'wOFF' ? 'woff' : start === 'OTTO' ? 'otf' : 'ttf'
}

/** The fonts that came with the app, from its own styles. */
function appFaces(): Face[] {
  return [...document.styleSheets].flatMap((sheet) =>
    [...sheet.cssRules].flatMap((item) => {
      if (!(item instanceof CSSFontFaceRule)) return []
      const say = (key: string) => item.style.getPropertyValue(key)
      const file = /url\("?([^")]+)"?\)/.exec(say('src'))?.[1]
      if (!file) return []
      const address = new URL(file, sheet.href ?? location.href).href
      return {
        family: say('font-family').replace(/["']/g, ''),
        weight: say('font-weight') || '400',
        italic: say('font-style') === 'italic',
        range: say('unicode-range'),
        kind: 'woff2',
        get: async () => new Uint8Array(await (await fetch(address)).arrayBuffer()),
      }
    }),
  )
}

/** Whether any of these letters is in a range such as U+0-FF, U+131. Every file has a space, so that does not count. */
export function inRange(range: string, text: string): boolean {
  if (!range) return true
  const parts = range.split(',').map((part) => {
    const [from, to] = part.trim().replace(/^U\+/i, '').split('-')
    return [parseInt(from.replaceAll('?', '0'), 16), parseInt((to ?? from).replaceAll('?', 'F'), 16)]
  })
  return [...text.replace(/\s/g, '')].some((letter) => parts.some(([from, to]) => letter.codePointAt(0)! >= from && letter.codePointAt(0)! <= to))
}

/** How far a font file is from the boldness that was asked for. A variable font has them all. */
export function offBy(weight: string, wanted: number): number {
  const [from, to = from] = weight.split(' ').map(Number)
  return wanted < from ? from - wanted : wanted > to ? wanted - to : 0
}

const ALWAYS = 'abc' // so that you can still change the words yourself

export type Fonts = { css: string; files: { name: string; get: Face['get'] }[]; families: string[] }

/** Every font file there is: the ones of the app, and your own. */
export async function allFaces(): Promise<Face[]> {
  const own = (await keptFonts()).map(({ family, weight, italic, bytes }): Face => ({
    family: cssNameOf(family),
    weight,
    italic,
    range: '',
    kind: kindOfFont(bytes),
    get: () => Promise.resolve(new Uint8Array(bytes)),
  }))
  return [...appFaces(), ...own]
}

/** The files of a font that come closest to how it was asked for. */
export function closestFaces(faces: Face[], { family, weight, italic }: Omit<Used, 'text'>): Face[] {
  const same = faces.filter((face) => face.family === family)
  const slanted = same.filter((face) => face.italic === italic)
  const right = slanted.length > 0 ? slanted : same // the browser slants it itself
  const closest = Math.min(...right.map((face) => offBy(face.weight, weight)))
  return right.filter((face) => offBy(face.weight, weight) === closest)
}

/** The font files that these words need, and the rules that load them. */
export async function fontsFor(all: Used[]): Promise<Fonts> {
  const faces = await allFaces()
  const chosen = new Set<Face>()
  for (const used of all) {
    for (const face of closestFaces(faces, used)) if (inRange(face.range, used.text + ALWAYS)) chosen.add(face)
  }
  const names = new Map((await keptFonts()).map(({ family }) => [cssNameOf(family), family]))
  const name = namer()
  const isStatic = (face: Face) => [...chosen].some((other) => other.family === face.family && other.weight !== face.weight)
  const files = [...chosen].map((face) => {
    const called = names.get(face.family) ?? plainName(face.family)
    const parts = [slug(called) || 'font', isStatic(face) && face.weight, face.italic && 'italic'].filter(Boolean)
    // Letters of another alphabet are in a file of their own, that only loads when they are used.
    const siblings = [...chosen].filter((f) => f.family === face.family && f.weight === face.weight && f.italic === face.italic)
    return { ...face, called, file: `fonts/${name(parts.join('-'))}.${face.kind}`, only: siblings.length > 1 ? face.range : '' }
  })
  const css = files.map(({ called, weight, italic, file, only, kind }) =>
    rule('@font-face', [
      `font-family: '${called.replace(/'/g, '')}'`,
      `src: url('${file}') format('${FORMATS[kind]}')`,
      `font-weight: ${weight}`,
      ...(italic ? ['font-style: italic'] : []),
      'font-display: swap',
      ...(only ? [`unicode-range: ${only}`] : []),
    ]),
  )
  const families = [...new Set(files.filter((f) => !names.has(f.family)).map((f) => f.called))]
  return { css: css.join('\n'), files: files.map(({ file, get }) => ({ name: file, get })), families }
}

/** A family as styles.css has to say it. */
export function sayFamily(family: string, own: Map<string, string>): string {
  return family
    .split(',')
    .map((part) => {
      const name = part.trim().replace(/['"]/g, '')
      const called = own.get(name) ?? plainName(name)
      return /^[\w-]+$/.test(called) ? called : `'${called.replace(/'/g, '')}'`
    })
    .join(', ')
}

export const HANKEN = FONTS.hanken.family.split(',')[0].replace(/'/g, '')

const LINE = /\n-{72}\n/

/** The licenses have to travel along with the fonts. */
export async function licensesFor(families: string[], solids: boolean): Promise<Entry[]> {
  const wanted = [...families.map((family) => `/${slug(family, 9)} `), ...(solids ? ['three '] : [])]
  if (wanted.length === 0) return []
  const all = (await (await fetch('/licenses.txt')).text()).split(LINE).slice(1)
  const parts = all.filter((part) => wanted.some((name) => part.trimStart().split('\n')[0].includes(name)))
  const text = `The licenses of the fonts${solids ? ' and the 3D library' : ''} in this folder. Keep this file with them.\n${parts.map((part) => `\n${'-'.repeat(72)}\n${part}`).join('')}`
  return [{ name: 'licenses.txt', bytes: new TextEncoder().encode(text) }]
}
