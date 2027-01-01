import { expect, test } from 'vitest'
import { addShape } from '../draw/shapes'
import { PHONE_WIDTH, phoneSlide, phoneWords } from './phone'
import { createShape } from './readyShapes'
import type { Slide } from './site'
import { fillSlide, LAYOUT_NAMES, type Measure } from './templates'
import { createContent, createThing, placeOf, type Content, type Thing } from './things'

// Every letter is half as wide as it is tall, so no browser is needed.
const measure: Measure = (look) => {
  const { text, size = 20, room = 400 } = look as { text: string; size?: number; room?: number }
  const lines = text.split('\n').flatMap((line) => {
    const all = ['']
    for (const word of line.split(' ')) {
      const longer = all.at(-1) ? `${all.at(-1)} ${word}` : word
      if ((longer.length * size) / 2 > room && all.at(-1)) all.push(word)
      else all[all.length - 1] = longer
    }
    return all
  })
  return { width: (Math.max(...lines.map((l) => l.length)) * size) / 2, height: lines.length * size * 1.5 }
}

const slide: Slide = { id: 'slide-1', name: 'One', ground: 'empty', height: 720, starts: true }
const words = (text: string, x: number, y: number, look: object = {}) => {
  const content = { type: 'text', font: 'body', color: '#000', size: 20, text, ...look }
  const { width, height } = measure(content as unknown as Parameters<Measure>[0])
  return createContent({ ...content, width, height } as Content, slide.id, [x + width / 2, y + height / 2])
}
const photo = (x: number, y: number, width: number, height: number) =>
  createContent({ type: 'picture', file: 'a', about: '', width, height, behind: false }, slide.id, [x + width / 2, y + height / 2])
const line = (x1: number, y1: number, x2: number, y2: number) => {
  const points = Array.from({ length: 20 }, (_, i): [number, number, number] => [x1 + ((x2 - x1) * i) / 19, y1 + ((y2 - y1) * i) / 19, 0.5])
  return createThing(addShape([], points, { color: '#000', size: 5, thinning: 0.6 }, 'smooth')!.strokes, 'smooth', slide.id)
}
const onPhone = (things: Thing[], how: Partial<Slide> = {}) => phoneSlide({ ...slide, ...how }, things, measure)
const placesOf = (things: Thing[], how?: Partial<Slide>) => {
  const small = onPhone(things, how)!
  return things.map((t) => placeOf(small.things.find((s) => s.id === t.id)!))
}

test('what was side by side goes below each other', () => {
  const [text, picture] = placesOf([words('We bake bread before you wake up', 70, 200, { room: 300 }), photo(500, 100, 450, 400)])
  expect(picture.top).toBeGreaterThan(text.top + text.height)
  expect(picture.width).toBeCloseTo(PHONE_WIDTH - 48)
  expect(picture.width / picture.height).toBeCloseTo(450 / 400) // not pulled out of shape
})

test('two columns are read one after the other', () => {
  const things = [photo(60, 60, 400, 300), photo(560, 60, 400, 300), words('First', 60, 375), words('Second', 560, 375)]
  const [one, two, first, second] = placesOf(things).map((p) => p.top)
  expect([one, first, two, second]).toEqual([one, two, first, second].sort((a, b) => a - b))
})

test('words get a size that can be read, without sticking out', () => {
  expect(phoneWords(12)).toBe(14)
  expect(phoneWords(20)).toBe(17)
  expect(phoneWords(90)).toBeLessThan(60)
  const [heading] = placesOf([words('Extraordinarily extraordinary', 40, 40, { size: 120, room: 900 })])
  expect(heading.left).toBeGreaterThanOrEqual(24)
  expect(heading.left + heading.width).toBeLessThanOrEqual(PHONE_WIDTH - 23.9)
})

test('a line under words stays under them', () => {
  const [text, under] = placesOf([words('Look here', 300, 200, { size: 40 }), line(300, 265, 480, 265)])
  expect(under.top).toBeGreaterThan(text.top + text.height * 0.8)
  expect(under.top).toBeLessThan(text.top + text.height + 20)
  expect(Math.abs(under.left - text.left)).toBeLessThan(6)
})

test('ink on a photo stays on the same spot of it', () => {
  const [picture, ink] = placesOf([photo(100, 100, 800, 500), line(300, 300, 500, 400), words('Hi', 100, 640)])
  expect((ink.left - picture.left) / picture.width).toBeCloseTo((300 - 100) / 800, 1)
  expect((ink.top - picture.top) / picture.height).toBeCloseTo((300 - 100) / 500, 1)
})

test('what lies on a card stays on it', () => {
  const card = createShape({ ready: 'rounded', use: 'box', width: 300, height: 300, color: '#000', fill: '#fff' } as never, slide.id, [250, 300])
  const [box, text] = placesOf([card, words('On the card', 140, 200), photo(600, 100, 300, 300)])
  expect(text.top).toBeGreaterThan(box.top)
  expect(text.top + text.height).toBeLessThan(box.top + box.height)
  expect(box.width).toBeGreaterThan(330)
})

test('a drawing, a template of your own and a switched off slide stay as they are', () => {
  expect(onPhone([line(100, 100, 300, 300), line(300, 300, 500, 100)])).toBeNull()
  expect(onPhone([words('Hi', 50, 50)], { asDrawn: true })).toBeNull()
  expect(onPhone([words('Hi', 50, 50)], { backdrop: 'a' })).toBeNull()
  expect(onPhone([])).toBeNull()
})

test('every template fits on a phone, and nothing covers something else', () => {
  for (const name of LAYOUT_NAMES) {
    const site = fillSlide({ slides: [slide], things: [] }, slide.id, name, null, measure)
    const small = phoneSlide(site.slides[0], site.things, measure)!
    expect(small.things.map((t) => t.id)).toEqual(site.things.map((t) => t.id))
    // A card as big as the slide is its background.
    const places = small.things.map(placeOf).filter((p) => p.width < PHONE_WIDTH - 24 || p.left !== 10)
    for (const p of places) {
      expect(p.left, name).toBeGreaterThanOrEqual(23)
      expect(p.left + p.width).toBeLessThanOrEqual(PHONE_WIDTH - 23)
      expect(p.top + p.height).toBeLessThan(small.height)
    }
    const texts = small.things.filter((t) => t.content?.type === 'text').map(placeOf)
    for (const [i, a] of texts.entries()) {
      for (const b of texts.slice(i + 1)) {
        const apart = a.top + a.height <= b.top + 1 || b.top + b.height <= a.top + 1 || a.left + a.width <= b.left || b.left + b.width <= a.left
        expect(apart, name).toBe(true)
      }
    }
  }
})
