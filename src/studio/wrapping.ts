import type { FontName } from './fonts'
import type { SolidShape } from './solids'

/** Words that lie on a solid and bend with it. The words themselves are those of the thing. */
export type Wrap = {
  way: Way
  size?: number // 1 is what suits the solid
  high?: number // where they go around it: -1 is the bottom and 1 the top
  face?: FontName
  color?: string // when it should not follow from the color under it
}
export type Way = 'once' | 'around' | 'all'

export const WAYS: Record<Way, string> = { once: 'Once', around: 'Around', all: 'All over' }

/**
 * How a surface is measured. Around a round one you go in a circle, along a ring you go over the top,
 * and a box has a front, a right, a back and a left.
 */
export type Course = {
  kind: 'ball' | 'round' | 'ring' | 'box' | 'own'
  wide: number // of a box: half its width and half its depth, where the words are
  deep: number
  radius: number // of the others
  way: number // all the way around
  front: number // how much of that you see from the front
  tall: number // half of the height that has room for words
  middle: number // the height where they are when you did not choose one
}

type Size = { wide: number; tall: number; deep: number }

/** The course that words take at a height. A cone is narrower near its tip, so there is less of it there. */
export function courseOf(shape: SolidShape, { wide, tall, deep }: Size, high = 0): Course {
  const box = (w: number, d: number, more: Partial<Course> = {}): Course => {
    return { kind: 'box', wide: w, deep: d, radius: 0, way: 4 * (w + d), front: w * 1.75, tall, middle: 0, ...more }
  }
  const round = (radius: number, more: Partial<Course>): Course => {
    return { kind: 'round', wide: 0, deep: 0, radius, way: 2 * Math.PI * radius, front: 2.1 * radius, tall, middle: 0, ...more }
  }
  const across = (wide + deep) / 2
  switch (shape) {
    case 'ball':
      return round(across * 0.98, { kind: 'ball', tall: tall * 0.98 })
    case 'cylinder':
      return round(across * 0.66, { tall: tall * 0.74 })
    case 'cone': {
      const [middle, room] = [-0.22, 0.5]
      return round(across * 0.78 * share(middle + high * room, 0.9, -0.76), { tall: tall * room, middle: middle * tall })
    }
    case 'pyramid': {
      const [middle, room] = [-0.22, 0.4]
      const left = 0.8 * share(middle + high * room, 0.86, -0.66) + 0.06 // its edges are soft
      return box(wide * left, deep * left, { tall: tall * room, middle: middle * tall })
    }
    case 'ring': {
      const radius = ((wide + tall) / 2) * 0.7
      return round(radius, { kind: 'ring', tall: radius * 0.65, front: radius * 3.6 })
    }
    case 'cube':
      return box(wide * 0.72, deep, { tall: tall * 0.72 })
    case 'own':
      return box(wide, deep, { kind: 'own', front: wide * 1.25, tall: tall * 0.85 })
    default:
      return box(wide, deep)
  }
}

/** How much is left of something pointed at this height: 1 at the bottom and 0 at the tip. */
const share = (at: number, tip: number, bottom: number) => Math.max(0.08, Math.min(1, (tip - at) / (tip - bottom)))

/** How the words are spread. `long` is how long they are and `gap` what comes after them, for letters of size 1. */
export function spread(course: Course, { way, size = 1, high = 0 }: Wrap, long: number, gap: number) {
  // Short words can be read from the front in one go. Long ones go on around the side.
  const fits = Math.max(course.front / long, course.tall * 0.34)
  const usual = way === 'all' ? course.tall * 0.4 : Math.min(course.tall * 0.66, fits)
  const at = course.middle + (way === 'all' ? 0 : high * course.tall)
  if (way === 'once') {
    // They may go on around the corner once you make them bigger, but never meet themselves.
    const letter = Math.min(Math.min(usual, course.front / long) * size, course.way / (long + gap))
    return { letter, every: course.way, at }
  }
  // They always fit a whole number of times, or two of them would run into each other at the back.
  const letter = Math.min(usual * size, course.way / (long + gap))
  const times = Math.max(1, Math.floor(course.way / (letter * (long + gap)) + 1e-6))
  return { letter, every: course.way / times, at }
}
