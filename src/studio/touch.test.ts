import { expect, it } from 'vitest'
import { contrast } from '../draw/color'
import { createButton, BUTTON_STYLES } from './buttonStyles'
import { createContent } from './things'
import { answerOf, answers, colorAt, shade, withTouch } from './touch'

const make = (name: string, color = '#0f2ef1') =>
  createButton(BUTTON_STYLES.find((s) => s.name === name)!, color, 'slide-1', [300, 300])

it('gets darker the more you touch it, and nearly black gets lighter', () => {
  expect(shade('#808080', 'over') > shade('#808080', 'press')).toBe(true)
  expect(shade('#808080', 'over') < '#808080').toBe(true)
  expect(shade('#111111', 'press') > shade('#111111', 'over')).toBe(true)
  expect(shade('#111111', 'over') > '#111111').toBe(true)
})

it('gives every button style three different colors', () => {
  for (const { name } of BUTTON_STYLES) {
    const { face } = answerOf(make(name))
    expect(new Set(Object.values(face!)).size, name).toBe(3)
    expect(answers(make(name))).toBe(true)
  }
})

it('gets lighter when dark words would get lost on a deeper color', () => {
  const on = (fill: string) => answerOf({ ...make('Pill'), fill })
  const light = on('#4f6bff')
  expect(light.words!.rest).toBe('#111111')
  expect(contrast('#111111', light.face!.press)).toBeGreaterThan(contrast('#111111', '#4f6bff'))
  expect(contrast('#ffffff', on('#0f2ef1').face!.press)).toBeGreaterThan(contrast('#ffffff', '#0f2ef1'))
})

it('fills an outlined button a little, and leaves its words alone', () => {
  const { face, words } = answerOf(make('Outline'))
  expect(face).toEqual({ rest: '#0f2ef100', over: '#0f2ef11f', press: '#0f2ef140' })
  expect(words).toEqual({ rest: '#0f2ef1', over: '#0f2ef1', press: '#0f2ef1' })
  expect(colorAt(make('Outline'), 'press')).toMatch(/^#[0-9a-f]{6}$/)
})

it('uses your own color, with words you can read on it', () => {
  const pill = withTouch(make('Pill'), { press: '#ffe100' })
  const { face, words } = answerOf(pill)
  expect(face!.press).toBe('#ffe100')
  expect(words).toEqual({ rest: '#ffffff', over: '#ffffff', press: '#111111' })
  expect(colorAt(pill, 'press')).toBe('#ffe100')
})

it('goes back to following its own color', () => {
  const pill = withTouch(make('Pill'), { press: '#ffe100', feel: 'lift' })
  expect(withTouch(pill, { press: undefined }).touch).toEqual({ feel: 'lift' })
  expect(withTouch(withTouch(pill, { press: undefined }), { feel: undefined }).touch).toBeUndefined()
})

it('answers with its ink when there is no surface, and with its words when it has no ink', () => {
  const pill = make('Outline', '#d9482b')
  const loose = { ...pill, goesTo: 'slide-2', strokes: pill.strokes.map((s) => ({ ...s, shape: undefined })) }
  expect(answerOf(loose as typeof pill).ink!.rest).toBe('#d9482b')
  expect(answerOf(loose as typeof pill).face).toBeNull()
  const text = createContent({ type: 'text', text: 'Read on', color: '#d9482b', font: 'body', width: 90, height: 30 }, 's', [50, 50])
  expect(answers(text)).toBe(false)
  expect(answers({ ...text, goesTo: 'slide-2' })).toBe(true)
  expect(new Set(Object.values(answerOf(text).words!)).size).toBe(3)
})
