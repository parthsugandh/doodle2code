import { describe, expect, it } from 'vitest'
import { newHistory, record, redo, undo } from './history'

describe('history', () => {
  const two = record(record(newHistory<string[]>([]), ['a']), ['a', 'b'])

  it('goes back and forward', () => {
    expect(undo(two).present).toEqual(['a'])
    expect(undo(undo(two)).present).toEqual([])
    expect(redo(undo(two)).present).toEqual(['a', 'b'])
  })

  it('does nothing at either end', () => {
    const empty = newHistory<string[]>([])
    expect(undo(empty)).toBe(empty)
    expect(redo(two)).toBe(two)
  })

  it('forgets the undone steps once you draw something new', () => {
    const changed = record(undo(two), ['a', 'c'])
    expect(redo(changed)).toBe(changed)
    expect(changed.present).toEqual(['a', 'c'])
  })

  it('counts one drag of a slider as one step', () => {
    const dragged = record(record(record(two, ['x'], 'slide'), ['y'], 'slide'), ['z'], 'slide')
    expect(dragged.present).toEqual(['z'])
    expect(undo(dragged).present).toEqual(['a', 'b'])
    const later = record(record(dragged, ['new']), ['w'], 'slide')
    expect(undo(later).present).toEqual(['new'])
  })

  it('does not record a step that changed nothing', () => {
    expect(record(two, two.present)).toBe(two)
  })
})
