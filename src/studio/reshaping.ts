import { sizeOf, type Point } from '../shape/geometry'
import type { Box, Shape } from '../shape/vector'
import type { Captured } from './capture'
import { pickAllCircled } from './circle'
import { keepNew } from './pictures'
import { changeSlide, type Site } from './site'
import { asPicture, kindOf, type Thing } from './things'

type Target = { element: HTMLElement | SVGElement; box: DOMRect; slide: string } & (
  | { kind: 'thing'; thing: number }
  | { kind: 'words' | 'picture'; part: string } // of the sample website
  | { kind: 'ground' } // the picture or drawing that fills the slide
)
export type Circled = { targets: Target[]; circle: Point[] }
export type Reshaping = {
  start: Captured
  place: { left: number; top: number; zoom: number } // of the slide on the screen
  paper: string
  near: Box | null
  targets: Target[]
  letters: number // how big they are, on the slide
  box: Box // of what you circled, on the slide
}

const TAP = 8 // px
const APART = 'thing-box' // boxes lie behind everything else

/** What you circled on one slide. The background only counts when there is nothing else in your circle. */
export function findCircled(circle: Point[]): Circled | null {
  const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(`.cell .canvas ${selector}`)]
  const slide = (element: Element) => element.closest<HTMLElement>('.cell')!.dataset.slide!
  const things = all('[data-thing]').map((element): Target => ({
    kind: 'thing',
    thing: Number(element.dataset.thing),
    element,
    box: element.getBoundingClientRect(),
    slide: slide(element),
  }))
  const parts = all('[data-change]:not([data-empty])').map((element): Target => {
    const kind = element.dataset.kind === 'picture' ? 'picture' : 'words'
    const box = kind === 'words' ? wordsBox(element) : (element.querySelector('svg, img') ?? element).getBoundingClientRect()
    return { kind, part: element.dataset.change!, element, box, slide: slide(element) }
  })
  let targets = pickAllCircled(circle, [...parts, ...things])
  if (targets.length === 0 && sizeOf(circle) > TAP) {
    const grounds = all('.ground > :is(.backdrop, .slide-art)').map((element): Target => {
      return { kind: 'ground', element, box: element.getBoundingClientRect(), slide: slide(element) }
    })
    targets = pickAllCircled(circle, grounds).slice(0, 1)
  }
  if (targets.length === 0) return null
  // A part of the sample keeps its own place on the page, so it cannot melt together with something else.
  const own = targets.filter(({ kind }) => kind === 'thing')
  targets = own.length > 0 ? own.filter((one) => one.slide === own[0].slide) : targets.slice(0, 1)
  const isBehind = ({ element }: Target) => Number(element.classList.contains(APART))
  return { targets: targets.sort((a, b) => isBehind(b) - isBehind(a)), circle }
}

/** As wide as the words, and as high as their lines. */
function wordsBox(element: HTMLElement): DOMRect {
  const range = document.createRange()
  range.selectNodeContents(element)
  const { left, width } = element.querySelector('img')?.getBoundingClientRect() ?? range.getBoundingClientRect()
  const { top, height } = element.getBoundingClientRect()
  return new DOMRect(left, top, width, height)
}

/** Turns it into shapes. This and the editor are only fetched once you use them. */
export async function beginReshaping({ targets, circle }: Circled, things: Thing[]): Promise<Reshaping> {
  const [{ capture }] = await Promise.all([import('./capture'), import('./Reshape')])
  const canvas = targets[0].element.closest<HTMLElement>('.canvas')!
  const shown = canvas.getBoundingClientRect()
  const place = { left: shown.left, top: shown.top, zoom: shown.width / canvas.offsetWidth }
  const onSlide = ({ left, top, width, height }: Box): Box => ({
    left: (left - place.left) / place.zoom,
    top: (top - place.top) / place.zoom,
    width: width / place.zoom,
    height: height / place.zoom,
  })
  const [first] = targets
  const box = onSlide(first.box)
  const [xs, ys] = [circle.map(([x]) => x), circle.map(([, y]) => y)]
  const [left, top] = [Math.min(...xs), Math.min(...ys)]
  const near = onSlide({ left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top })
  const isPart = targets.length === 1 && near.width * near.height < box.width * box.height * 0.6 && sizeOf(circle) > TAP
  const start = await capture(targets.map(({ element }) => element), things, place)
  if (start.shapes.length === 0) throw new Error('There is nothing to reshape')
  const letters = parseFloat(getComputedStyle(first.element).fontSize)
  return { start, place, paper: paperUnder(first.element), near: isPart ? near : null, targets, letters, box }
}

/** The color you see behind something. */
function paperUnder(element: Element): string {
  const { left, top, width, height } = element.getBoundingClientRect()
  const canvas = element.closest('.canvas')!
  const [x, y] = [Math.max(1, Math.min(innerWidth - 1, left + width / 2)), Math.max(1, Math.min(innerHeight - 1, top + height / 2))]
  const under = document.elementsFromPoint(x, y).filter((one) => canvas.contains(one) && !element.contains(one))
  for (const one of [...under, canvas.querySelector('.ground')!]) {
    const color = getComputedStyle(one).backgroundColor
    if (!/^(transparent|rgba\(.*, 0\))$/.test(color)) return color
  }
  return '#fff'
}

/** Puts what you made in the place of what you circled, as one picture that stays sharp at any size. */
export async function finishReshaping(
  { start, targets, letters, box }: Reshaping,
  shapes: Shape[],
): Promise<{ change: (site: Site) => Site; saved: boolean }> {
  const { boxOfShapes, together, writeSvg } = await import('../shape/vector')
  const [first] = targets
  if (first.kind === 'thing') {
    const ids = targets.flatMap((one) => (one.kind === 'thing' ? [one.thing] : []))
    if (shapes.length === 0) return { change: (site) => ({ ...site, things: site.things.filter((t) => !ids.includes(t.id)) }), saved: true }
    const room = boxOfShapes(shapes)
    const { file, saved } = await keep(writeSvg(shapes, room), room)
    const change = (site: Site): Site => {
      const old = site.things.filter((t) => ids.includes(t.id))
      const last = old.at(-1)
      if (!last) return site
      const about = old.map((t) => (t.content?.type === 'picture' ? t.content.about : '')).filter(Boolean).join(' ') || start.text
      const goesTo = old.find((t) => t.goesTo)?.goesTo ?? null
      const front = old.findLast((t) => kindOf(t) !== 'box') ?? last // something in front of a box stays in front
      const made = { ...asPicture(front, file, about, room), goesTo }
      return { ...site, things: site.things.flatMap((t) => (t.id === last.id ? [made] : ids.includes(t.id) ? [] : [t])) }
    }
    return { change, saved }
  }
  // Words may get more room than they had. A picture and the background keep to theirs.
  const room = first.kind === 'words' && shapes.length > 0 ? together(box, boxOfShapes(shapes)) : box
  const { file, saved } = await keep(writeSvg(shapes, room), room)
  const change = (site: Site) => {
    if (first.kind === 'ground') return changeSlide(site, first.slide, { backdrop: file })
    const slide = site.slides.find((s) => s.id === first.slide)
    return changeSlide(site, first.slide, {
      pictures: { ...slide?.pictures, [first.part]: file },
      widths: { ...slide?.widths, [first.part]: Math.round((room.width / letters) * 1000) / 1000 },
    })
  }
  return { change, saved }
}

const keep = (svg: string, { width, height }: Box) => keepNew(new Blob([svg], { type: 'image/svg+xml' }), width, height)
