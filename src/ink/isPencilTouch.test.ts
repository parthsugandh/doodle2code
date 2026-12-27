import { expect, it } from 'vitest'
import { isPencilTouch } from './isPencilTouch'

it('spots the Pencil, even with a palm on the glass', () => {
  expect(isPencilTouch([{ touchType: 'stylus' }])).toBe(true)
  expect(isPencilTouch([{ touchType: 'direct' }, { touchType: 'stylus' }])).toBe(true)
})

it('leaves fingers alone', () => {
  expect(isPencilTouch([{ touchType: 'direct' }])).toBe(false)
  expect(isPencilTouch([{}])).toBe(false) // browsers that do not say what touched
})
