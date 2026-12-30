import { drawingOf, sizeIn } from './solidDrawing'
import { deepOf, isKey } from './solids'
import type { Spec } from './solidStage'
import { faceOf, frameOf, kindOf, type Thing } from './things'

/** Everything the stage has to know to draw it. */
export function specOf(thing: Thing, moves: Spec['moves'], detail: number): Spec {
  const { strokes, scale } = thing
  const { shape, turn, wrap, topping } = thing.solid!
  const { unit, wide, tall } = sizeIn(frameOf(strokes))
  const isFlat = isKey(shape) || shape === 'own'
  const gives = kindOf(thing) !== 'button' || thing.touch?.feel === 'still' ? 0 : isFlat ? 0.62 : shape === 'cube' ? 0.3 : 0
  return {
    shape,
    wide,
    tall,
    deep: deepOf(thing),
    drawing: shape === 'own' ? drawingOf(strokes) : null,
    color: colorOf(thing),
    look: thing.look,
    wrap: wrap ?? null,
    ...(topping && { topping: { ...topping, drawing: undefined }, bit: topping.drawing ? drawingOf(topping.drawing) : null }),
    turn,
    moves,
    unit: unit * scale,
    detail,
    pushes: gives,
  }
}

export const colorOf = (thing: Thing) => faceOf(thing) ?? thing.strokes[0].color

/** How a solid moves. A button that turned all the way around could not be read. */
export function movesOf(thing: Thing, plays: 'once' | 'always' | undefined): Spec['moves'] {
  const { wrap } = thing.solid!
  const readable = wrap && wrap.way !== 'once' // from every side
  if (!plays || (thing.motion !== 'tilt' && thing.motion !== 'turn')) return 'no'
  if (thing.motion === 'tilt') return plays === 'once' ? 'no' : 'follows'
  return plays === 'once' ? 'once' : kindOf(thing) === 'button' && !readable ? 'sways' : 'always'
}
