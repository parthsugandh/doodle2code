import { brightness, contrast, hexToHsv, hsvToHex, mix, readableOn } from '../draw/color'
import { bodyOf, faceOf, kindOf, wordsStyle, type Thing } from './things'

/** How a button moves when you press it. */
export const FEELS = { shrink: 'Shrink', lift: 'Lift', ripple: 'Ripple', still: 'Still' }
export type Feel = keyof typeof FEELS
/** A solid gives way instead. A flat ring would not lie on it. */
export const SOLID_FEELS = { shrink: 'Push in', lift: 'Lift', still: 'Still' } as Record<Feel, string>

export function feelOf({ touch, solid }: Pick<Thing, 'touch' | 'solid'>): Feel {
  const feel = touch?.feel ?? 'shrink'
  return solid && feel === 'ripple' ? 'shrink' : feel
}

/** The moments a button has colors for. */
export const MOMENTS = { rest: 'Normal', over: 'Hover', press: 'Pressed' }
export type Moment = keyof typeof MOMENTS

/** What you chose for when someone touches it. Anything you did not choose follows from its own color. */
export type Touch = { over?: string; press?: string; feel?: Feel }

type Three = Record<Moment, string>
/** Its surface, its loose ink and its words, at every moment. */
export type Answer = { face: Three | null; ink: Three | null; words: Three | null }

const SHADE = { over: 0.12, press: 0.26 }
const TINT = { over: '1f', press: '40' } // how much of its ink fills a button you can see through
const NEARLY_BLACK = 0.03

/**
 * A little deeper. Pale colors get more of their own color instead of turning grey, and what is
 * nearly black gets lighter, or you would not see it.
 */
export function shade(color: string, moment: 'over' | 'press'): string {
  const much = SHADE[moment]
  if (brightness(color) < NEARLY_BLACK) return mix(color, '#ffffff', much)
  const { h, s, v } = hexToHsv(color)
  return hsvToHex({ h, s: Math.min(1, s * (1 + 4 * much)), v: v * (1 - much * (0.45 + 0.55 * s)) })
}

/** The same under words, but lighter when dark words would get lost on it. */
function deeper(face: string, moment: 'over' | 'press', words: string) {
  const deep = shade(face, moment)
  const isLost = contrast(words, deep) < 4 && contrast(words, deep) < contrast(words, face)
  return isLost ? mix(face, '#ffffff', SHADE[moment]) : deep
}

/** Whether a visitor can press it. */
export const answers = (thing: Thing) => kindOf(thing) === 'button' || thing.goesTo !== null

/** The colors it has when nobody touches it, under your pointer, and while you press it. */
export function answerOf(thing: Thing): Answer {
  const { content, touch = {}, strokes, look } = thing
  const three = (color: string): Three => ({
    rest: color,
    over: touch.over ?? shade(color, 'over'),
    press: touch.press ?? shade(color, 'press'),
  })
  if (content) return { face: null, ink: null, words: content.type === 'text' ? three(content.color) : null }

  const ink = strokes[0].color
  if (!bodyOf(strokes) && !thing.solid) return { face: null, ink: three(ink), words: null }

  const face = faceOf(thing)
  const words = wordsStyle(thing).color
  // On a color of your own, the words turn black or white if they have to.
  const wordsOn = (own: string | undefined) => (own ? readableOn(own) : words)
  return {
    face: face
      ? look === 'neon' && !thing.fill
        ? { rest: face, over: touch.over ?? mix(face, ink, 0.2), press: touch.press ?? mix(face, ink, 0.45) } // more light
        : { rest: face, over: touch.over ?? deeper(face, 'over', words), press: touch.press ?? deeper(face, 'press', words) }
      : { rest: `${ink}00`, over: touch.over ?? ink + TINT.over, press: touch.press ?? ink + TINT.press },
    ink: null,
    words: { rest: words, over: wordsOn(touch.over), press: wordsOn(touch.press) },
  }
}

/** The same thing with one more choice, or one less. */
export function withTouch(thing: Thing, part: Touch): Thing {
  const all = Object.entries({ ...thing.touch, ...part }).filter(([, value]) => value !== undefined)
  return { ...thing, touch: all.length > 0 ? Object.fromEntries(all) : undefined }
}

/** The color of one moment, to start from when you choose another. */
export function colorAt(thing: Thing, moment: Moment): string {
  const { face, ink, words } = answerOf(thing)
  const color = (face ?? ink ?? words)![moment]
  return color.length > 7 ? strokesColor(thing, moment) : color
}

/** A see-through tint, as the plain color it looks like on white. */
function strokesColor({ strokes }: Thing, moment: Moment) {
  const share = moment === 'rest' ? 0 : parseInt(TINT[moment], 16) / 255
  return mix('#ffffff', strokes[0].color, share)
}

/** For studio.css, which goes from one to the other. */
export function answerStyle(answer: Answer): Record<string, string> {
  const style: Record<string, string> = {}
  for (const [part, three] of Object.entries(answer)) {
    if (three) for (const [moment, color] of Object.entries(three)) style[`--${part}-${moment}`] = color
  }
  return style
}
