import { describe, expect, it } from 'vitest'
import { pickCircled } from './circle'
import { linkName, linkOf, readAddress, setLink } from './links'
import { copySlide, removeSlide, SAMPLE_SITE } from './site'
import { createThing } from './things'

const logo = { slide: 'slide-1', part: 'brand', name: 'Logo' }

describe('web addresses', () => {
  it.each([
    ['example.com', 'https://example.com/'],
    [' www.example.com/shop?a=1 ', 'https://www.example.com/shop?a=1'],
    ['http://example.com', 'http://example.com/'],
    ['hello@example.com', 'mailto:hello@example.com'],
    ['+44 20 7946 0000', 'tel:+442079460000'],
  ])('reads %s', (typed, address) => expect(readAddress(typed)).toBe(address))

  it.each(['', 'shop', 'two words', 'javascript:alert(1)', 'data:text/html,x', 'https://', 'a@b', '.com'])(
    'turns away %s',
    (typed) => expect(readAddress(typed)).toBeNull(),
  )
})

describe('linking', () => {
  it('links something that was already on the slide, and takes it off again', () => {
    const linked = setLink(SAMPLE_SITE, logo, 'slide-3')
    expect(linkOf(linked, logo)).toBe('slide-3')
    expect(linkName(linked, linkOf(linked, logo))).toBe('How we work')
    expect(linkOf(setLink(linked, logo, null), logo)).toBeNull()
  })

  it('forgets links to a deleted slide, but keeps them on a copy', () => {
    const linked = setLink(SAMPLE_SITE, logo, 'slide-3')
    expect(linkOf(removeSlide(linked, 'slide-3'), logo)).toBeNull()
    expect(linkOf(removeSlide(linked, 'slide-4'), logo)).toBe('slide-3')
    const { site, id } = copySlide(linked, 'slide-1')
    expect(linkOf(site, { ...logo, slide: id })).toBe('slide-3')
  })

  it('links the floating logo, also after other changes to the website', () => {
    const linked = setLink(SAMPLE_SITE, { logo: true }, 'slide-3')
    expect(linkOf(linked, { logo: true })).toBe('slide-3')
    expect(linkOf(copySlide(linked, 'slide-1').site, { logo: true })).toBe('slide-3')
    expect(linkOf(removeSlide(linked, 'slide-4'), { logo: true })).toBe('slide-3')
    expect(linkOf(removeSlide(linked, 'slide-3'), { logo: true })).toBeNull()
    expect(linkOf(setLink(linked, { logo: true }, null), { logo: true })).toBeNull()
  })

  it('names links to the web', () => {
    const thing = createThing([], 'smooth')
    const site = setLink({ ...SAMPLE_SITE, things: [thing] }, { thing: thing.id }, 'https://www.example.com/')
    expect(linkName(site, linkOf(site, { thing: thing.id }))).toBe('example.com')
    expect(removeSlide(site, 'slide-3').things[0].goesTo).toBe('https://www.example.com/')
  })
})

describe('circling', () => {
  const at = (name: string, left: number, top: number, width: number, height: number) => ({
    name,
    box: { left, top, width, height },
  })
  const page = [at('logo', 460, 36, 110, 30), at('title', 72, 180, 560, 240), at('pot', 610, 90, 360, 600)]
  const around = (x: number, y: number, rx: number, ry: number) =>
    Array.from({ length: 30 }, (_, i): [number, number] => [
      x + rx * Math.cos(i / 4.6),
      y + ry * Math.sin(i / 4.6),
    ])
  const pick = (...circle: Parameters<typeof around>) => pickCircled(around(...circle), page)?.name

  it('finds what is inside the circle', () => {
    expect(pick(515, 50, 80, 36)).toBe('logo')
    expect(pick(350, 300, 300, 140)).toBe('title')
    expect(pick(515, 50, 45, 20)).toBe('logo') // cuts through it
    expect(pick(790, 400, 60, 60)).toBe('pot') // a part of something big
  })

  it('finds what a tap touches, and nothing in an empty spot', () => {
    expect(pick(515, 50, 0, 0)).toBe('logo')
    expect(pick(200, 600, 60, 40)).toBeUndefined()
  })

  it('prefers a button over the big thing behind it', () => {
    const all = [...page, at('button', 700, 300, 160, 60)]
    expect(pickCircled(around(780, 330, 95, 45), all)?.name).toBe('button')
  })
})
