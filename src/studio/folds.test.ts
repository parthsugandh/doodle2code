import { describe, expect, it } from 'vitest'
import { foldedHeight, partsOf } from './folds'

describe('questions that open and close', () => {
  it('are kept apart by an empty line', () => {
    expect(partsOf('Why?\nBecause.\nReally.\n\nWhen?\nNow.')).toEqual([
      { question: 'Why?', answer: 'Because.\nReally.' },
      { question: 'When?', answer: 'Now.' },
    ])
    expect(partsOf('\n\nOnly this\n \n\n')).toEqual([{ question: 'Only this', answer: '' }])
  })

  it('are as tall as with the longest answer open', () => {
    const tall = (answer: string) => answer.split('\n').length * 30
    expect(foldedHeight('a\n1\n2\n\nb\n1', 20, tall)).toBe(Math.ceil(2 * 3.1 * 20 + 60 + 1.1 * 20))
  })
})
