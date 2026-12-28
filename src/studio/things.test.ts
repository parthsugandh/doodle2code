import { describe, expect, it } from 'vitest'
import { readableOn } from '../draw/color'
import { addShape } from '../draw/shapes'
import type { Point } from '../shape/geometry'
import { handDrawn, lines } from '../shape/handDrawn'
import {
  addStroke,
  bodyOf,
  createContent,
  canLook,
  createThing,
  eraseAdded,
  eraseThings,
  faceOf,
  kindOf,
  placeOf,
  refit,
  resize,
  thingAt,
  wordsStyle,
  type Thing,
} from './things'

const ink = { color: '#0f2ef1', size: 6, thinning: 0 }
const box = (x: number, y: number, w: number, h: number): Point[] => [
  [x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y],
]
const draw = (...shapes: Point[][]) =>
  shapes.reduce(
    (all, places) => addShape(all, handDrawn(lines(places)), ink, 'perfect')!.strokes,
    [] as ReturnType<typeof createThing>['strokes'],
  )

describe('guessing what a drawing is', () => {
  it('takes a wide closed shape for a button and anything else for an icon', () => {
    expect(kindOf({ kind: null, strokes: draw(box(50, 50, 300, 100)) })).toBe('button')
    expect(kindOf({ kind: null, strokes: draw(box(50, 50, 150, 150)) })).toBe('icon')
    expect(kindOf({ kind: null, strokes: draw([[50, 50], [350, 60]]) })).toBe('icon')
  })

  it('goes with your choice over its guess', () => {
    expect(kindOf({ kind: 'box', strokes: draw(box(50, 50, 300, 100)) })).toBe('box')
  })
})

describe('the body of a drawing', () => {
  it('is its biggest closed shape, whichever was drawn first', () => {
    const strokes = draw(box(100, 100, 30, 30), box(50, 50, 300, 200))
    expect(bodyOf(strokes)?.stroke).toBe(strokes[1])
  })

  it('does not exist for loose lines', () => {
    expect(bodyOf(draw([[50, 50], [350, 60]]))).toBeNull()
  })
})

describe('words on a button', () => {
  const strokes = draw(box(100, 100, 300, 100))

  it('sit in the middle and shrink to fit', () => {
    const short = wordsStyle({ words: 'Shop', fill: null, look: 'flat', strokes })
    const long = wordsStyle({ words: 'See everything we made this year', fill: null, look: 'flat', strokes })
    expect(short.x).toBeCloseTo(250, -1)
    expect(short.y).toBeCloseTo(150, -1)
    expect(long.size).toBeLessThan(short.size)
  })

  it('stay readable on any fill', () => {
    expect(wordsStyle({ words: 'Shop', fill: '#0f2ef1', look: 'flat', strokes }).color).toBe('#ffffff')
    expect(readableOn('#f7d325')).toBe('#111111')
  })
})

describe('drawing on the page', () => {
  const hand = (places: Point[]) => handDrawn(lines(places))
  const drawOn = (things: Thing[], chosen: number | null, ...strokes: Point[][]) =>
    strokes.reduce((page, places) => addStroke(page.things, page.id, hand(places), ink, 'perfect'), {
      things,
      id: chosen as number,
    })
  const wide = box(100, 100, 300, 100)

  it('keeps strokes near the chosen thing together and starts a new one elsewhere', () => {
    const smile = drawOn([], null, box(100, 100, 100, 100), [[130, 170], [170, 172]])
    expect(smile.things).toHaveLength(1)
    expect(drawOn(smile.things, smile.id, box(500, 500, 100, 100)).things).toHaveLength(2)
  })

  it('makes one box from four lines, even when opposite sides come first', () => {
    const page = drawOn(
      [], null,
      [[100, 100], [400, 100]], [[400, 260], [100, 260]], [[400, 102], [400, 258]], [[100, 258], [100, 102]],
    )
    expect(page.things).toHaveLength(1)
    expect(kindOf(page.things[0])).toBe('button')
  })

  it('starts something new inside a box', () => {
    const { things, id } = drawOn([], null, wide)
    const boxed = things.map((t) => ({ ...t, kind: 'box' as const }))
    expect(drawOn(boxed, id, box(150, 120, 80, 50)).things).toHaveLength(2)
  })

  it('puts ink where the Pencil was, also on something moved and resized', () => {
    const { things, id } = drawOn([], null, wide)
    const moved = [{ ...things[0], x: 200, y: 50, scale: 1.5 }]
    const dot = addStroke(moved, id, [[500, 270, 0.5]], ink, 'smooth').things[0].strokes.at(-1)!
    expect(dot.points[0][0] * 1.5 + 200).toBeCloseTo(500)
    expect(dot.points[0][1] * 1.5 + 50).toBeCloseTo(270)
  })

  it('erases only what it touches, and removes things with nothing left', () => {
    const { things } = drawOn([], null, wide)
    expect(eraseThings(things, [700, 700], [710, 700], 20)).toBe(things)
    expect(eraseThings(things, [250, 90], [250, 110], 20)[0].strokes.length).toBeGreaterThan(0)
    expect(eraseThings(things, [250, 150], [251, 150], 900)).toHaveLength(0)
  })
})

describe('moving and resizing', () => {
  const thing = createThing(draw(box(100, 120, 300, 100)), 'perfect')

  it('keeps the top left corner still, and never gets too small to grab', () => {
    const bigger = placeOf(resize(thing, 1.8))
    expect(bigger.left).toBeCloseTo(placeOf(thing).left)
    expect(bigger.top).toBeCloseTo(placeOf(thing).top)
    expect(resize(thing, -5).scale).toBeGreaterThan(0)
  })

  it('is found where it is now, not where it was drawn', () => {
    const moved = { ...thing, x: 400 }
    expect(thingAt([moved], [150, 150])).toBeUndefined()
    expect(thingAt([moved], [600, 150])).toBe(moved)
  })
})

describe('looks', () => {
  const closed = draw(box(50, 50, 300, 100))
  const open = draw([[50, 50], [350, 60]])

  it('gives a surface a colour that suits the look, unless you chose one', () => {
    expect(faceOf({ fill: null, look: 'flat', strokes: closed })).toBeNull()
    expect(faceOf({ fill: null, look: 'puffy', strokes: closed })).toBe(ink.color)
    expect(faceOf({ fill: '#ff0000', look: 'puffy', strokes: closed })).toBe('#ff0000')
    expect(faceOf({ fill: '#ff0000', look: 'metal', strokes: open })).toBeNull()
  })

  it('only offers glass when there is a surface', () => {
    expect(canLook('glass', closed)).toBe(true)
    expect(canLook('glass', open)).toBe(false)
    expect(canLook('neon', open)).toBe(true)
  })

  it('keeps words readable on every look', () => {
    const words = (look: Thing['look']) => wordsStyle({ words: 'Shop', fill: null, look, strokes: closed }).color
    expect(words('puffy')).toBe('#ffffff')
    expect(words('metal')).toBe('#111111')
    expect(words('glass')).toBe(ink.color)
  })
})

describe('pictures and words', () => {
  const picture = createContent(
    { type: 'picture', file: 'a', about: '', behind: false, width: 400, height: 300 },
    'slide-1',
    [500, 350],
  )

  it('sit around the spot where they were added, and can be resized', () => {
    expect(placeOf(picture)).toEqual({ left: 300, top: 200, width: 400, height: 300 })
    expect(placeOf(resize(picture, 0.5))).toEqual({ left: 300, top: 200, width: 200, height: 150 })
    expect(thingAt([picture], [310, 210])).toBe(picture)
  })

  it('can be drawn on, without becoming part of the drawing', () => {
    const { things } = addStroke([picture], picture.id, handDrawn(lines(box(400, 250, 100, 60))), ink, 'smooth')
    expect(things).toHaveLength(2)
    expect(things[0]).toBe(picture)
  })

  it('are rubbed out when the eraser starts on them', () => {
    expect(eraseAdded([picture], [310, 210], 10)).toEqual([])
    expect(eraseAdded([picture], [292, 210], 10)).toEqual([])
    const missed = [picture]
    expect(eraseAdded(missed, [100, 100], 10)).toBe(missed)
  })

  it('stay when the eraser is there for the ink on top', () => {
    const { things } = addStroke([picture], null, handDrawn(lines(box(400, 250, 100, 60))), ink, 'smooth')
    expect(eraseAdded(things, [450, 280], 10)).toBe(things)
    expect(eraseThings(things, [390, 280], [410, 280], 10)).toContain(picture)
  })

  it('stay when they lie behind the rest, where the eraser often passes', () => {
    const things = [{ ...picture, content: { ...picture.content!, behind: true } } as Thing]
    expect(eraseAdded(things, [310, 210], 10)).toBe(things)
  })

  it('can lie behind the rest', () => {
    const behind = { ...picture, content: { ...picture.content!, behind: true } } as Thing
    expect([kindOf(picture), kindOf(behind)]).toEqual(['icon', 'box'])
  })
})

describe('words that change size', () => {
  const words = { type: 'text' as const, text: 'Hi', font: 'heading' as const, color: '#000', width: 100, height: 60 }
  const at = (x: number, align?: 'left' | 'center' | 'right') => createContent({ ...words, align }, 'slide-1', [x, 200])
  const grow = (thing: Thing, width: number) => placeOf(refit(thing, { ...words, ...(thing.content as typeof words), width }))

  it('stay put on the side they line up with', () => {
    expect(grow(at(400), 200).left).toBe(350)
    expect(grow(at(400, 'center'), 200).left).toBe(300)
    expect(grow(at(400, 'right'), 200).left).toBe(250)
  })

  it('do not slide off the page, unless you put them there', () => {
    expect(grow(at(950), 300).left).toBe(724)
    expect(grow(at(1000), 300).left).toBe(950)
  })
})
