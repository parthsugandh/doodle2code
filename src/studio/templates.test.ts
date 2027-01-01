import { describe, expect, it } from 'vitest'
import { PALETTES, STYLES, type Look, type PaletteName, type StyleName } from './designs'
import { foldedHeight } from './folds'
import { sizeOfWords } from './fonts'
import { BUTTON_STYLES, createButton } from './buttonStyles'
import { addSlide, EMPTY_SITE } from './site'
import { fillSlide, LAYOUT_NAMES, restyleSite, redesign, type Measure } from './templates'
import { addStroke, canLook, kindOf, placeOf, type Thing } from './things'

// Letters are about half as wide as they are tall. Real ones can only be measured in a browser.
const measure: Measure = (words) => {
  const lines = words.text.split('\n')
  const size = sizeOfWords(words)
  return { width: Math.max(...lines.map((l) => l.length)) * size * 0.5, height: lines.length * size * 1.2 }
}
const look: Look = { palette: 'blue', style: 'modern' }

/** How easy it is to read one color on another (WCAG): from 1 to 21. */
function contrast(a: string, b: string) {
  const [light, dark] = [a, b]
    .map((hex) => {
      const [r, g, bl] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * bl
    })
    .sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

describe('colors of a template', () => {
  it.each(Object.keys(PALETTES) as PaletteName[])('%s can be read, and tells its colors apart', (name) => {
    const { paper, card, ink, quiet, main } = PALETTES[name]
    for (const under of [paper, card]) {
      expect(contrast(ink, under)).toBeGreaterThan(7)
      expect(contrast(quiet, under)).toBeGreaterThan(4.5)
      expect(contrast(main, under)).toBeGreaterThan(3)
    }
    expect(new Set([paper, card, ink, quiet, main]).size).toBe(5)
  })
})

describe('templates', () => {
  it.each(LAYOUT_NAMES)('%s stays on its slide, in every style', (name) => {
    for (const style of Object.keys(STYLES) as StyleName[]) {
      const { things, slides } = fillSlide(EMPTY_SITE, 'slide-1', name, { ...look, style }, measure)
      expect(things.length).toBeGreaterThan(0)
      for (const { left, top, width, height } of things.map(placeOf)) {
        expect(Math.min(left, top)).toBeGreaterThanOrEqual(0)
        expect(left + width).toBeLessThanOrEqual(1024)
        expect(top + height).toBeLessThanOrEqual(slides[0].height)
      }
    }
  })

  it('leave the other slides alone, and replace each other', () => {
    const first = fillSlide(EMPTY_SITE, 'slide-1', 'cards', look, measure)
    const { site, id } = addSlide(first)
    const second = fillSlide(fillSlide(site, id, 'prices', look, measure), id, 'quote', null, measure)
    expect(second.things.filter((t) => t.slide === 'slide-1')).toEqual(first.things)
    expect(second.things.filter((t) => t.slide === id)).toHaveLength(2)
    expect(second.slides[1].design).toEqual({ palette: 'night', style: 'classic', art: 'flower' })
  })

  const colorsOf = (things: Thing[]) => things.map((t) => (t.content?.type === 'text' ? t.content.color : [t.fill, t.strokes[0].color]))

  it('take on other colors and letters, and can go back', () => {
    const before = fillSlide(EMPTY_SITE, 'slide-1', 'prices', look, measure)
    const design = before.slides[0].design!
    const night = redesign(before, 'slide-1', { ...design, palette: 'night', style: 'bold' }, measure)
    expect(colorsOf(night.things).flat()).not.toContain(PALETTES.blue.main)
    expect(colorsOf(night.things).flat()).toContain(PALETTES.night.main)
    const back = redesign(night, 'slide-1', design, measure)
    expect(colorsOf(back.things)).toEqual(colorsOf(before.things))
    back.things.map(placeOf).forEach((place, i) => {
      const was = placeOf(before.things[i])
      expect(Math.abs(place.left - was.left)).toBeLessThan(12)
      expect(Math.abs(place.height - was.height)).toBeLessThan(4)
    })
  })

  it('keep a color you chose yourself', () => {
    const site = fillSlide(EMPTY_SITE, 'slide-1', 'opening', look, measure)
    const yours = site.things.map((t) => (t.content?.type === 'text' ? { ...t, content: { ...t.content, color: '#d9482b' } } : t))
    const changed = redesign({ ...site, things: yours }, 'slide-1', { ...site.slides[0].design!, palette: 'mint' }, measure)
    expect(colorsOf(changed.things)[0]).toBe('#d9482b')
  })
})

describe('one set of colors for the whole website', () => {
  const own = '#5b2ee5 #ff8a5c #fff6ea' as const
  const colorsIn = (things: Thing[]) => new Set(things.flatMap((t) => (t.content?.type === 'text' ? [t.content.color] : [t.fill, t.strokes[0].color])))

  it('goes to every slide with a template, and not to the others', () => {
    const first = fillSlide(EMPTY_SITE, 'slide-1', 'cards', look, measure)
    const { site, id } = addSlide(first)
    const second = fillSlide(site, id, 'steps', null, measure)
    const { site: all, id: last } = addSlide(second)
    const next = restyleSite(all, { palette: own }, measure)
    expect(next.slides.map((s) => s.design?.palette)).toEqual([own, own, undefined])
    expect(next.slides[1].design).toMatchObject({ style: 'classic', art: 'corners' })
    expect(colorsIn(next.things)).toContain('#5b2ee5')
    expect(colorsIn(next.things)).not.toContain(PALETTES.blue.main)
    expect(next.slides.find((s) => s.id === last)).toBe(all.slides[2])
  })

  it('gives every slide with a template the same letters', () => {
    const { site, id } = addSlide(fillSlide(EMPTY_SITE, 'slide-1', 'opening', look, measure))
    const two = fillSlide(site, id, 'steps', null, measure)
    const next = restyleSite(two, { style: 'bold' }, measure)
    expect(next.slides.map((s) => s.design?.style)).toEqual(['bold', 'bold'])
    expect(next.slides.map((s) => s.design?.palette)).toEqual(two.slides.map((s) => s.design?.palette))
    const faces = new Set(next.things.flatMap((t) => (t.content?.type === 'text' ? [t.content.face] : [])))
    expect(faces).toEqual(new Set([STYLES.bold.heading, STYLES.bold.body]))
  })

  it('keeps words and shapes easy to see on every card, in any colors', () => {
    for (const name of LAYOUT_NAMES) {
      const start = fillSlide(EMPTY_SITE, 'slide-1', name, null, measure)
      for (const palette of Object.keys(PALETTES) as (keyof typeof PALETTES)[]) {
        const { things } = restyleSite(start, { palette }, measure)
        things.forEach((thing, i) => {
          const { left, top, width, height } = placeOf(thing)
          const [x, y] = [left + width / 2, top + height / 2]
          const card = things.slice(0, i).findLast((other) => {
            const box = placeOf(other)
            return kindOf(other) === 'box' && x > box.left && x < box.left + box.width && y > box.top && y < box.top + box.height
          })
          if (thing.content?.type !== 'text') return
          expect(thing.content.color).toMatch(/^#/)
          const under = card?.fill ?? PALETTES[palette].paper
          expect(contrast(thing.content.color, under), `${name} ${palette} ${thing.content.text}`).toBeGreaterThan(2.9)
        })
      }
    }
  })

  it('never lets taller letters run into each other, and can go back', () => {
    // Some letters are a lot taller than others.
    const real: Measure = (words) => {
      const grow = 1 + (words.face!.length % 5) / 10
      const tall = (text: string) => measure({ ...words, text }).height * grow
      return { ...measure(words), height: words.folds ? foldedHeight(words.text, words.size!, tall) : tall(words.text) }
    }
    const tops = (things: Thing[]) => things.map((t) => placeOf(t).top)
    for (const name of LAYOUT_NAMES) {
      const start = fillSlide(EMPTY_SITE, 'slide-1', name, look, real)
      for (const style of Object.keys(STYLES) as StyleName[]) {
        const next = restyleSite(start, { style }, real)
        const loose = next.things.filter((t) => kindOf(t) !== 'box')
        const isArt = loose.map((t) => !t.content && kindOf(t) === 'icon')
        const places = loose.map(placeOf)
        for (const [i, a] of places.entries()) {
          expect(a.top, `${name} ${style}`).toBeGreaterThanOrEqual(0)
          expect(a.top + a.height, `${name} ${style}`).toBeLessThanOrEqual(next.slides[0].height)
          for (const [n, b] of places.slice(i + 1).entries()) {
            if (isArt[i] && isArt[i + 1 + n]) continue // a picture can have several shapes
            const apart = a.left + a.width <= b.left || b.left + b.width <= a.left
            if (!apart) expect(Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top), `${name} ${style} ${JSON.stringify([a, b])}`).toBeLessThan(1)
          }
        }
        // Columns stay in line.
        const faces = (t: Thing) => (t.content?.type === 'text' ? t.content.font : kindOf(t))
        start.things.forEach((a, i) =>
          start.things.forEach((b, j) => {
            if (faces(a) !== faces(b) || placeOf(a).top !== placeOf(b).top) return
            expect(placeOf(next.things[i]).top).toBeCloseTo(placeOf(next.things[j]).top)
          }),
        )
        // Sizes are whole numbers, so it can end up a few px away, but never further each time.
        let back = start
        for (let n = 0; n < 4; n++) back = restyleSite(restyleSite(back, { style }, real), { style: 'modern' }, real)
        tops(back.things).forEach((top, i) => expect(Math.abs(top - tops(start.things)[i]), `${name} ${style} ${i}`).toBeLessThan(3))
      }
    }
  })

  it('can change again and again, also through one, two and hard to read colors', () => {
    const start = fillSlide(EMPTY_SITE, 'slide-1', 'steps', look, measure)
    const through = (['#ffe600', '#ffe600 #ffffff', '#808080 #808080', own] as const).reduce(
      (site, palette) => restyleSite(site, { palette }, measure),
      start,
    )
    expect(through.things).toEqual(restyleSite(start, { palette: own }, measure).things)
    expect(restyleSite(through, { palette: 'blue' }, measure).things).toEqual(start.things)
  })

  it('leaves what you drew alone, also in the color of a button', () => {
    const site = fillSlide(EMPTY_SITE, 'slide-1', 'opening', look, measure)
    const line = [0, 40, 80, 120, 160].map((x): [number, number, number] => [600 + x, 600 + (x % 80), 0.5])
    const ink = { color: PALETTES.blue.main, size: 6, thinning: 0.5 }
    const { things, id } = addStroke(site.things, null, line, ink, 'smooth', 'slide-1')
    const drawn = things.find((t) => t.id === id)
    expect(restyleSite({ ...site, things }, { palette: own }, measure).things.find((t) => t.id === id)).toBe(drawn)
  })
})

describe('button styles', () => {
  it.each(BUTTON_STYLES)('$name is a real button in the middle of its spot', (style) => {
    const thing = createButton(style, '#0f2ef1', 'slide-1', [500, 300])
    const { left, top, width, height } = placeOf(thing)
    expect([left + width / 2, top + height / 2]).toEqual([expect.closeTo(500), expect.closeTo(300)])
    expect(thing).toMatchObject({ kind: 'button', words: style.words })
    expect(canLook(thing.look, thing.strokes)).toBe(true)
  })
})
