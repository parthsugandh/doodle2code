import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Spec } from './solidStage'
import { drawingOf, sizeIn } from './solidDrawing'
import { deepOf, isKey } from './solids'
import { faceOf, frameOf, kindOf, type Thing } from './things'

type Stage = typeof import('./solidStage')

// Three.js is big, so it only comes along once there is a solid to show.
let stage: Stage | 'none' | null = null
let coming: Promise<void> | null = null
const fetchStage = () =>
  (coming ??= import('./solidStage').then(
    (loaded) => void (stage = loaded.can3D() ? loaded : 'none'),
    () => void (stage = 'none'), // no internet, perhaps
  ))

const SHARP = 1.25 // the page may be shown a little bigger than it is

/** A picture that moves a little is not always exactly as big. That is no reason to draw it again. */
const inSteps = (size: number) => 2 ** (Math.ceil(Math.log2(Math.max(0.05, size)) * 2) / 2)

type Props = {
  thing: Thing
  colored?: boolean // its color comes from studio.css, because it answers to a touch
  moves: Spec['moves']
  small?: boolean // in the pictures of your slides
  words: ReactNode
  flat: ReactNode // what to show where 3D cannot be
}

/** A solid with its words on it. */
export function SolidLook({ thing, colored, moves, small, words, flat }: Props) {
  const own = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const shown = useRef<ReturnType<Stage['show']> | null>(null)
  const [state, setState] = useState<Stage | 'none' | null>(stage)
  useEffect(() => {
    if (state) return
    let gone = false
    fetchStage().then(() => gone || setState(stage))
    return () => void (gone = true)
  }, [state])

  const { strokes, scale } = thing
  const { shape, turn } = thing.solid!
  const color = faceOf(thing) ?? strokes[0].color

  // Straight away and not a moment later, so that it never blinks.
  useLayoutEffect(() => {
    if (!state || state === 'none' || !canvas.current || !own.current) return
    const pixels = Math.min(devicePixelRatio, 2)
    const seen = small ? inSteps(own.current.getBoundingClientRect().height / own.current.offsetHeight) : 1
    const { unit, wide, tall } = sizeIn(frameOf(strokes))
    const isFlat = isKey(shape) || shape === 'own'
    const gives = kindOf(thing) !== 'button' || thing.touch?.feel === 'still' ? 0 : isFlat ? 0.62 : shape === 'cube' ? 0.3 : 0
    const spec: Spec = {
      shape,
      wide,
      tall,
      deep: deepOf(thing),
      drawing: shape === 'own' ? drawingOf(strokes) : null,
      color,
      look: thing.look,
      wrap: thing.solid!.wrap ?? null,
      turn,
      moves,
      unit: unit * scale,
      detail: pixels * SHARP * seen,
      pushes: gives,
    }
    const written = own.current.querySelector<HTMLElement>('.words')
    if (shown.current) shown.current.update(spec, written)
    else shown.current = state.show(canvas.current, written, spec)
  })
  useLayoutEffect(
    () => () => {
      shown.current?.stop()
      shown.current = null
    },
    [],
  )

  if (state === 'none') return flat
  return (
    <span ref={own} className={`solid solid-${thing.look}${kindOf(thing) === 'button' ? ' solid-button' : ''}`} style={{ '--glow': color } as CSSProperties}>
      <span className="solid-shadow" />
      <canvas ref={canvas} aria-hidden="true" style={{ color: colored ? 'var(--face)' : color }} />
      {words}
    </span>
  )
}
