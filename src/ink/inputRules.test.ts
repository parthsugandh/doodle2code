import { describe, expect, it } from 'vitest'
import { createInputRules } from './inputRules'

const pencil = { touchType: 'stylus' }
const skin = { touchType: 'direct' }

describe('drawing', () => {
  it('lets only the pen draw', () => {
    const rules = createInputRules()
    expect(rules.startStroke(1, 'pen')).toBe(true)
    expect(rules.isDrawing(1)).toBe(true)
    expect(rules.startStroke(2, 'touch')).toBe(false)
    expect(rules.startStroke(3, 'mouse')).toBe(false)
    expect(rules.isDrawing(2)).toBe(false)
    expect(rules.isDrawing(1)).toBe(true)
  })

  it('lets others draw for a tool that allows it, but never next to the pen', () => {
    const rules = createInputRules()
    expect(rules.startStroke(1, 'touch', ['mouse'])).toBe(false)
    expect(rules.startStroke(2, 'mouse', ['mouse'])).toBe(true)
    expect(rules.startStroke(3, 'pen', ['mouse'])).toBe(true)
    expect(rules.startStroke(4, 'mouse', ['mouse'])).toBe(false)
    expect(rules.isDrawing(3)).toBe(true)
  })

  it('lets the pen take over from a palm that seemed to draw', () => {
    const rules = createInputRules()
    expect(rules.startStroke(1, 'touch', ['touch'], 0)).toBe(true)
    expect(rules.startStroke(2, 'pen', ['touch'], 60)).toBe(true)
    expect(rules.isDrawing(1)).toBe(false)
    rules.endStroke(2, 1000)
    expect(rules.startStroke(3, 'touch', ['touch'], 1200)).toBe(false) // the hand that still rests there
    expect(rules.startStroke(4, 'touch', ['touch'], 1600)).toBe(true)
  })

  it('lets a finger write quickly, one letter after the other', () => {
    const rules = createInputRules()
    rules.startStroke(1, 'touch', ['touch'], 0)
    rules.endStroke(1, 100)
    expect(rules.startStroke(2, 'touch', ['touch'], 150)).toBe(true)
  })

  it('takes two fingers for scrolling, but not one that comes later', () => {
    const rules = createInputRules()
    rules.startStroke(1, 'touch', ['touch'], 0)
    expect(rules.isScrolling(1, 50)).toBe(false)
    expect(rules.isScrolling(2, 400)).toBe(false)
    expect(rules.isDrawing(1)).toBe(true)
    rules.endStroke(1, 500)
    rules.startStroke(2, 'touch', ['touch'], 600)
    expect(rules.isScrolling(2, 700)).toBe(true)
    expect(rules.isDrawing(2)).toBe(false)
    rules.startStroke(3, 'pen', [], 800)
    expect(rules.isScrolling(2, 810)).toBe(false)
  })

  it('goes on with a mouse whose last click was lost', () => {
    const rules = createInputRules()
    rules.startStroke(1, 'mouse', ['mouse'], 0)
    expect(rules.startStroke(1, 'mouse', ['mouse'], 900)).toBe(true)
  })

  it('ignores a hovering pen', () => {
    const rules = createInputRules()
    expect(rules.isDrawing(1)).toBe(false)
    rules.startStroke(1, 'pen')
    expect(rules.endStroke(1, 0)).toBe(true)
    expect(rules.isDrawing(1)).toBe(false)
  })

  it('does not end the stroke when a palm lifts', () => {
    const rules = createInputRules()
    rules.startStroke(1, 'pen')
    expect(rules.endStroke(2, 0)).toBe(false)
    expect(rules.isDrawing(1)).toBe(true)
  })

  it('still draws if the end of the last stroke never arrived', () => {
    const rules = createInputRules()
    rules.startStroke(1, 'pen')
    expect(rules.startStroke(9, 'pen')).toBe(true)
    expect(rules.isDrawing(9)).toBe(true)
  })
})

describe('scrolling', () => {
  it('leaves fingers to the browser', () => {
    const rules = createInputRules()
    expect(rules.blocksScroll([skin], 0)).toBe(false)
    expect(rules.blocksScroll([{}], 0)).toBe(false) // browsers that don't say what touched
  })

  it('never lets the Pencil scroll', () => {
    const rules = createInputRules()
    expect(rules.blocksScroll([pencil], 0)).toBe(true)
    expect(rules.blocksScroll([skin, pencil], 0)).toBe(true)
  })

  it('blocks a palm during a stroke and just after it, then lets fingers scroll', () => {
    const rules = createInputRules()
    rules.startStroke(1, 'pen')
    expect(rules.blocksScroll([skin], 1000)).toBe(true)
    rules.endStroke(1, 2000)
    expect(rules.blocksScroll([skin], 2300)).toBe(true)
    expect(rules.blocksScroll([skin], 2600)).toBe(false)
  })
})
