import { OLD_NAMES, PAGE_PARTS, type PagePart } from '../page/parts'
import { paletteOf, type Design } from './designs'
import type { Point } from '../shape/geometry'
import type { LogoText } from './brand'
import type { OwnLogo } from './ownLogo'
import { copyThing, createContent, kindOf, placeOf, type Content, type Thing } from './things'

/**
 * The website you are making, as slides. Slides that are joined become one long web page;
 * a slide with `starts` on begins a new one. A link goes to a slide, so it keeps working
 * however you rearrange them.
 */
export type Slide = {
  id: string
  name: string
  ground: PagePart | 'empty' // what is on it before you draw
  height: number // in page units; it can always be pulled taller
  starts: boolean // always true for the first slide
  backdrop?: string // your own template: a picture that fills the slide
  design?: Design // colors and background, on a slide that was empty
  links?: Record<string, string> // from parts that were already on it, by the part's name
  words?: Record<string, string> // yours, instead of the ones that were already on it
  pictures?: Record<string, string> // yours too; empty when you took the picture away
  widths?: Record<string, number> // of the parts you reshaped, in the size of the letters they were made of
  stays?: boolean // the next slide slides over it
  menu?: boolean // a button at the top goes to it, on a website with one web page
  asDrawn?: boolean // on a phone it stays as you drew it, instead of being rearranged
}
export type Site = {
  name?: string // once you give it one
  slides: Slide[]
  things: Thing[]
  hidePageButtons?: boolean // when you draw your own way from page to page
  still?: boolean // nothing arrives while you scroll; it is all simply there
  logo?: OwnLogo // on the finished website
  logoText?: LogoText // the name beside it; without it, a website without a logo shows its own name
}

/** Every picture of your own that the website shows. */
export function picturesIn({ slides, things, logo }: Site): Set<string> {
  return new Set([
    ...(logo ? [logo.file] : []),
    ...slides.flatMap((s) => [...Object.values(s.pictures ?? {}), ...(s.backdrop ? [s.backdrop] : [])]),
    ...[...things, ...(logo?.drawn ?? [])].flatMap((t) => (t.content?.type === 'picture' ? [t.content.file] : [])),
  ])
}

export const MOST_SLIDES = 24
export const SLIDE_HEIGHT = 720 // about one iPad screen
const SHORTEST = 360
export const PAGE_WIDTH = 1024 // the same as in PageFrame

export const SAMPLE_SITE: Site = {
  slides: (Object.keys(PAGE_PARTS) as PagePart[]).map((ground, i) => ({
    id: `slide-${i + 1}`,
    name: PAGE_PARTS[ground],
    ground,
    height: SLIDE_HEIGHT,
    starts: i === 0,
  })),
  things: [],
}

/** Slides that still have the name an older sample gave them get the new one. Yours stay. */
export function renewNames(site: Site): Site {
  const renew = (slide: Slide) =>
    slide.ground !== 'empty' && slide.name === OLD_NAMES[slide.ground]
      ? { ...slide, name: PAGE_PARTS[slide.ground] }
      : slide
  return { ...site, slides: site.slides.map(renew) }
}

export const EMPTY_SITE: Site = {
  slides: [{ id: 'slide-1', name: 'Home', ground: 'empty', height: SLIDE_HEIGHT, starts: true }],
  things: [],
}

/** The finished website: each web page is a list of slides, one below the other. */
export function webPages(slides: Slide[]): Slide[][] {
  const pages: Slide[][] = []
  for (const slide of slides) {
    if (slide.starts || pages.length === 0) pages.push([slide])
    else pages[pages.length - 1].push(slide)
  }
  return pages
}

/** The color of the slide that you scroll here from. */
export function colorBefore(slides: Slide[], slide: Slide): string | undefined {
  const before = slides[slides.indexOf(slide) - 1]
  return before?.design && !slide.starts ? paletteOf(before.design).paper : undefined
}

/** Whether a slide has the same big card as the one before, which stays. Then it looks like one card that slides over another. */
export function liesOver(before: Slide | undefined, slide: Slide, things: Thing[]): boolean {
  if (!before?.stays || slide.starts || before.height !== slide.height) return false
  if (before.design?.palette !== slide.design?.palette || before.design?.art !== slide.design?.art) return false
  const cardOf = ({ id }: Slide) => {
    const first = things.find((t) => t.slide === id)
    return first && kindOf(first) === 'box' ? placeOf(first) : null
  }
  const [a, b] = [cardOf(before), cardOf(slide)]
  return Boolean(a && b && b.width > PAGE_WIDTH * 0.8 && (['left', 'top', 'width', 'height'] as const).every((side) => Math.abs(a[side] - b[side]) < 1))
}

/** The buttons at the top: the web pages or, when there is only one, the slides you chose. */
export function menuOf({ slides, hidePageButtons }: Pick<Site, 'slides' | 'hidePageButtons'>): Slide[] {
  if (hidePageButtons) return []
  const pages = webPages(slides)
  return pages.length > 1 ? pages.map(([first]) => first) : slides.filter((slide) => slide.menu)
}

function nextNumber(slides: Slide[]) {
  return Math.max(0, ...slides.map((s) => Number(s.id.replace('slide-', '')) || 0)) + 1
}

/** Adds an empty slide after another one, or at the end. */
export function addSlide(site: Site, after?: string, starts = false): { site: Site; id: string } {
  const number = nextNumber(site.slides)
  const slide: Slide = {
    id: `slide-${number}`,
    name: `Slide ${number}`,
    ground: 'empty',
    height: SLIDE_HEIGHT,
    starts,
  }
  const at = after ? site.slides.findIndex((s) => s.id === after) + 1 : site.slides.length
  return { site: { ...site, slides: site.slides.toSpliced(at, 0, slide) }, id: slide.id }
}

/**
 * Copies a slide and everything on it, right after the original. Each copied thing remembers
 * what it was copied from, so that later it can move smoothly from one slide to the next.
 */
export function copySlide(site: Site, id: string): { site: Site; id: string } {
  const at = site.slides.findIndex((s) => s.id === id)
  const original = site.slides[at]
  const copy = { ...original, id: `slide-${nextNumber(site.slides)}`, name: `${original.name} copy`, starts: false }
  const things = site.things.filter((t) => t.slide === id).map((t) => copyThing(t, copy.id))
  return {
    site: { ...site, slides: site.slides.toSpliced(at + 1, 0, copy), things: [...site.things, ...things] },
    id: copy.id,
  }
}

/** Takes a slide out. If a web page began with it, the page now begins with the next slide. */
function takeOut(slides: Slide[], id: string): Slide[] {
  const at = slides.findIndex((s) => s.id === id)
  const left = slides.toSpliced(at, 1)
  if (slides[at].starts && left[at]) left[at] = { ...left[at], starts: true }
  return left
}

/** Takes away a slide, what you drew on it, and every link that went there. */
export function removeSlide(site: Site, id: string): Site {
  const { slides, things } = site
  const without = (links: Record<string, string>) =>
    Object.fromEntries(Object.entries(links).filter(([, goesTo]) => goesTo !== id))
  return {
    ...site,
    slides: takeOut(slides, id).map((s) => (s.links ? { ...s, links: without(s.links) } : s)),
    things: things
      .filter((t) => t.slide !== id)
      .map((t) => (t.goesTo === id ? { ...t, goesTo: null } : t)),
  }
}

/** Moves a slide to another place in the row. A web page of only this slide stays one. */
export function moveSlide(site: Site, id: string, to: number): Site {
  const { slides } = site
  const from = slides.findIndex((s) => s.id === id)
  const place = Math.max(0, Math.min(to, slides.length - 1))
  if (from === place) return site
  const alone = slides[from].starts && (slides[from + 1]?.starts ?? true)
  const moved = takeOut(slides, id).toSpliced(place, 0, { ...slides[from], starts: alone || place === 0 })
  // In front of a page, it joins that page.
  if (place === 0 && !alone) moved[1] = { ...moved[1], starts: false }
  return { ...site, slides: moved }
}

export function changeSlide(site: Site, id: string, change: Partial<Slide>): Site {
  return { ...site, slides: site.slides.map((s) => (s.id === id ? { ...s, ...change } : s)) }
}

/** Whether there is nothing on a slide yet, so that a template can go on it. */
export const isFree = ({ slides, things }: Site, id: string) => {
  const slide = slides.find((s) => s.id === id)
  return slide?.ground === 'empty' && !slide.backdrop && !things.some((t) => t.slide === id)
}

/** Words from a PDF, and where their middle is on the slide. */
export type Written = { content: Content; middle: Point }
export type Backdrop = { file: string; width: number; height: number; words?: Written[]; things?: Thing[] }

/** Your own templates, each of them once, to use again. The words on them come along. */
export function ownTemplates({ slides, things }: Site): { slide: Slide; things: Thing[] }[] {
  return slides
    .filter((s, i) => s.backdrop && slides.findIndex((other) => other.backdrop === s.backdrop) === i)
    .map((slide) => ({ slide, things: things.filter((t) => t.slide === slide.id && t.content?.type === 'text') }))
}

/** Puts your own templates on slides: the first on this one while it is still free, each of the others on a new one. */
export function addBackdrops(site: Site, id: string, backdrops: Backdrop[]): { site: Site; id: string } {
  let now = { site, id }
  let first = id
  for (const [i, { file, width, height, words = [], things = [] }] of backdrops.entries()) {
    const free = i === 0 && isFree(site, id)
    if (!free && now.site.slides.length >= MOST_SLIDES) break
    if (!free) now = addSlide(now.site, now.id)
    if (i === 0) first = now.id
    const tall = Math.max(SHORTEST, Math.round((PAGE_WIDTH * height) / width))
    const changed = changeSlide(now.site, now.id, { backdrop: file, height: tall, design: undefined })
    const written = words.map(({ content, middle }) => createContent(content, now.id, middle))
    now = { ...now, site: { ...changed, things: [...changed.things, ...written, ...things.map((t) => copyThing(t, now.id))] } }
  }
  return { site: now.site, id: first }
}

/** Pulls a slide taller or shorter, but never so short that it cuts off what you drew. */
export function stretchSlide(site: Site, id: string, height: number): Site {
  const lowest = site.things
    .filter((t) => t.slide === id)
    .map((t) => placeOf(t).top + placeOf(t).height + 20)
  return changeSlide(site, id, { height: Math.round(Math.max(SHORTEST, height, ...lowest)) })
}

/**
 * The slide to look at after undo or redo: the one that changed or, if that is gone, the
 * one now in its place.
 */
export function slideToShow(before: Site, after: Site, current: string): string {
  const isNew = <T>(list: T[]) => (item: T) => !list.includes(item)
  const changed =
    after.things.find(isNew(before.things))?.slide ??
    before.things.find(isNew(after.things))?.slide ??
    after.slides.find(isNew(before.slides))?.id ??
    current
  if (after.slides.some((s) => s.id === changed)) return changed
  const at = before.slides.findIndex((s) => s.id === changed)
  return after.slides[Math.max(0, Math.min(at, after.slides.length) - 1)].id
}
