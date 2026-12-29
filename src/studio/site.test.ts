import { describe, expect, it } from 'vitest'
import { createLine } from '../draw/drawing'
import { setLink } from './links'
import { isSite } from './saved'
import { addSlide, changeSlide, copySlide, EMPTY_SITE, moveSlide, removeSlide, renewNames, SAMPLE_SITE, slideToShow, stretchSlide, webPages, type Site, addBackdrops, isFree, picturesIn } from './site'
import { createThing, idsAfter } from './things'

const ink = { color: '#000', size: 6, thinning: 0 }
const button = createThing([createLine('M10 500 L200 500', ink)], 'smooth', 'a')

/** 'a b | c' is two web pages: one of a and b joined, and one of c. */
function siteOf(plan: string): Site {
  const slides = plan.split(' | ').flatMap((page) =>
    page.split(' ').map((id, i) => ({ ...EMPTY_SITE.slides[0], id, starts: i === 0 })),
  )
  return { slides, things: [button] }
}
const planOf = (site: Site) =>
  webPages(site.slides).map((page) => page.map((s) => s.id).join(' ')).join(' | ')

describe('slides', () => {
  it('starts with a sample that is one long page', () => {
    expect(webPages(SAMPLE_SITE.slides)).toHaveLength(1)
  })

  it('adds a slide after the one you are on, with its own address', () => {
    const { site, id } = addSlide(EMPTY_SITE, 'slide-1')
    expect(id).toBe('slide-2')
    expect(planOf(addSlide(site, 'slide-1').site)).toBe('slide-1 slide-3 slide-2')
    expect(planOf(addSlide(site, undefined, true).site)).toBe('slide-1 slide-2 | slide-3')
  })

  it('splits and joins web pages', () => {
    expect(planOf(changeSlide(siteOf('a b c'), 'b', { starts: true }))).toBe('a | b c')
    expect(planOf(changeSlide(siteOf('a | b c'), 'b', { starts: false }))).toBe('a b c')
  })

  it.each([
    ['a b c', 'c', 0, 'c a b'],
    ['a b c', 'a', 2, 'b c a'],
    ['a b c | d', 'b', 0, 'b a c | d'],
    ['a b c | d', 'd', 0, 'd | a b c'],
    ['a | b | c', 'a', 1, 'b | a | c'],
    ['a | b c', 'b', 0, 'b a | c'],
  ])('moves in %s: %s to place %i', (plan, id, to, result) => {
    const moved = moveSlide(siteOf(plan), id, to)
    expect(planOf(moved)).toBe(result)
    expect(moved.slides[0].starts).toBe(true)
  })

  it('takes links away together with the slide they went to', () => {
    const linked = setLink(siteOf('a b | c'), { thing: button.id }, 'b')
    expect(removeSlide(linked, 'b').things[0].goesTo).toBeNull()
    expect(removeSlide(linked, 'c').things[0].goesTo).toBe('b')
    expect(removeSlide(linked, 'a').things).toHaveLength(0)
    expect(planOf(removeSlide(linked, 'a'))).toBe('b | c')
  })

  it('copies a slide, and remembers that the drawings are the same', () => {
    const { site, id } = copySlide(siteOf('a b'), 'a')
    expect(planOf(site)).toBe(`a ${id} b`)
    const [first, second] = site.things
    expect(second).toMatchObject({ slide: id, twin: first.twin })
    expect(second.id).not.toBe(first.id)
  })

  it('never gets so short that a drawing is cut off', () => {
    expect(stretchSlide(siteOf('a b'), 'b', 100).slides[1].height).toBe(360)
    expect(stretchSlide(siteOf('a b'), 'a', 100).slides[0].height).toBeGreaterThan(500)
    expect(stretchSlide(siteOf('a b'), 'a', 1000).slides[0].height).toBe(1000)
  })

  it('shows what undo changed', () => {
    const site = siteOf('a b c')
    expect(slideToShow(site, setLink(site, { thing: button.id }, 'b'), 'c')).toBe('a')
    expect(slideToShow(site, removeSlide(site, 'c'), 'c')).toBe('b')
    expect(slideToShow(removeSlide(site, 'c'), site, 'a')).toBe('c')
    expect(slideToShow(site, site, 'b')).toBe('b')
  })
})

describe('saved work', () => {
  it('can be stored and read back', () => {
    const site = siteOf('a b')
    expect(structuredClone(site)).toEqual(site)
  })

  it('from the older sample gets its new names, and keeps yours', () => {
    const named = (names: string[]) => ({
      ...SAMPLE_SITE,
      slides: SAMPLE_SITE.slides.map((s, i) => ({ ...s, name: names[i] })),
    })
    const old = named(['Home', 'From the last firing', 'How we work', 'Visit the shed'])
    expect(renewNames(old)).toEqual(SAMPLE_SITE)
    const yours = named(['Start', 'Mugs', 'About me', 'Find me'])
    expect(renewNames(yours)).toEqual(yours)
  })

  it('is not mistaken for something else', () => {
    expect(isSite({ version: 1, site: SAMPLE_SITE })).toBe(true)
    expect(isSite({ version: 2, site: SAMPLE_SITE })).toBe(false)
    expect(isSite({ version: 1, site: { slides: [], things: [] } })).toBe(false)
  })

  it('keeps new drawings from taking a number that is in use', () => {
    const stroke = { ...createLine('M0 0 L9 9', ink), id: 9000 }
    idsAfter([{ ...button, id: 5000, strokes: [stroke] }])
    expect(createThing([], 'smooth').id).toBe(5001)
    expect(createLine('M0 0 L9 9', ink).id).toBe(9001)
  })
})

describe('your own templates', () => {
  const page = { file: 'one', width: 1440, height: 900 }

  it('fill a free slide, in their own shape', () => {
    const { site, id } = addBackdrops(EMPTY_SITE, 'slide-1', [page])
    expect(id).toBe('slide-1')
    expect(site.slides).toHaveLength(1)
    expect(site.slides[0]).toMatchObject({ backdrop: 'one', height: 640 })
    expect(isFree(site, 'slide-1')).toBe(false)
    expect(picturesIn(site)).toEqual(new Set(['one']))
  })

  it('go on new slides, in order, when there is something already', () => {
    const { site, id } = addBackdrops(SAMPLE_SITE, 'slide-1', [page, { ...page, file: 'two' }])
    expect(site.slides.map((s) => s.backdrop)).toEqual([undefined, 'one', 'two', undefined, undefined, undefined])
    expect(id).toBe(site.slides[1].id)
  })
})
