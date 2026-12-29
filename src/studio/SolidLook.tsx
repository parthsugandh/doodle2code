import { useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { ForFiles } from './forFiles'
import type { Spec } from './solidStage'
import { colorOf, specOf } from './solidSpec'
import { kindOf, type Thing } from './things'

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
export function SolidLook(props: Props) {
  return useContext(ForFiles) ? <Frame {...props} /> : <Live {...props} />
}

function Live({ thing, colored, moves, small, words, flat }: Props) {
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

  // Straight away and not a moment later, so that it never blinks.
  useLayoutEffect(() => {
    if (!state || state === 'none' || !canvas.current || !own.current) return
    const pixels = Math.min(devicePixelRatio, 2)
    const seen = small ? inSteps(own.current.getBoundingClientRect().height / own.current.offsetHeight) : 1
    const spec = specOf(thing, moves, pixels * SHARP * seen)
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
  return <Frame own={own} canvas={canvas} thing={thing} colored={colored} words={words} />
}

type FrameProps = Pick<Props, 'thing' | 'colored' | 'words'> & { own?: Ref<HTMLSpanElement>; canvas?: Ref<HTMLCanvasElement> }

function Frame({ thing, colored, words, own, canvas }: FrameProps) {
  const color = colorOf(thing)
  return (
    <span ref={own} className={`solid solid-${thing.look}${kindOf(thing) === 'button' ? ' solid-button' : ''}`} style={{ '--glow': color } as CSSProperties}>
      <span className="solid-shadow" />
      <canvas ref={canvas} aria-hidden="true" style={{ color: colored ? 'var(--face)' : color }} />
      {words}
    </span>
  )
}
