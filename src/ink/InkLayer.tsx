import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { createInputRules } from './inputRules'
import { toPagePoint } from './pagePoint'
import { strokeToPath, type InkPoint } from './stroke'
import './InkLayer.css'

export type Stroke = {
  points: InkPoint[] // what the Pencil did, kept so step 2 can clean it up
  path: string // what we draw on screen
}

type Props = {
  strokes: Stroke[]
  thickness: number // for new strokes; finished ones keep their own
  onStroke: (stroke: Stroke) => void
}

/** A see-through sheet over the page. The Pencil draws on it; the browser scrolls it for fingers. */
export function InkLayer({ strokes, thickness, onStroke }: Props) {
  // Refs hold values that change many times a second. Unlike state, changing
  // one doesn't make React redraw, which keeps the ink close to the Pencil.
  const rulesRef = useRef<ReturnType<typeof createInputRules> | null>(null)
  const livePoints = useRef<InkPoint[]>([])
  const livePath = useRef<SVGPathElement>(null)
  const frame = useRef(0)
  const layer = useRef<HTMLDivElement>(null)

  // Cancelling touchmove tells Safari "this touch is ours". We do that for the Pencil
  // and a resting palm, which stops them scrolling. It also stops Scribble (Apple's
  // handwriting-to-text) swallowing quick strokes. Fingers are left to Safari.
  // React can't do this through onTouchMove: it listens in "passive" mode, where
  // cancelling is not allowed. See https://mikepk.com/2020/10/iOS-safari-scribble-bug/
  useEffect(() => {
    const element = layer.current
    const claim = (event: TouchEvent) => {
      const block = getRules().blocksScroll(event.touches, performance.now())
      if (block && event.cancelable) event.preventDefault()
    }
    element?.addEventListener('touchmove', claim, { passive: false })
    return () => element?.removeEventListener('touchmove', claim)
  }, [])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function getRules() {
    rulesRef.current ??= createInputRules()
    return rulesRef.current
  }

  function addPoints(event: ReactPointerEvent<HTMLDivElement>) {
    // The Pencil reports more often than the screen redraws. The browser bundles
    // the extra points into one event; unpacking them keeps fast curves round.
    // Safari only offers this on https pages, so fall back to the event itself.
    const bundled = event.nativeEvent.getCoalescedEvents?.() ?? []
    const samples = bundled.length > 0 ? bundled : [event.nativeEvent]

    // Store where the ink is on the page, not on the screen, so it stays on its
    // spot after scrolling or turning the iPad.
    const shown = event.currentTarget.getBoundingClientRect()
    const pageWidth = event.currentTarget.offsetWidth
    for (const s of samples) {
      livePoints.current.push([...toPagePoint(s, shown, pageWidth), s.pressure])
    }

    // However many events arrive, draw at most once per screen refresh.
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      livePath.current?.setAttribute('d', strokeToPath(livePoints.current, thickness))
    })
  }

  function finishStroke() {
    cancelAnimationFrame(frame.current)
    livePath.current?.setAttribute('d', '')
    const points = livePoints.current
    livePoints.current = []
    if (points.length > 0) onStroke({ points, path: strokeToPath(points, thickness) })
  }

  function handleDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!getRules().startStroke(event.pointerId, event.pointerType)) return
    finishStroke() // only does something if the last stroke's end got lost
    // Keep getting this Pencil's events even if it slides over the button.
    event.currentTarget.setPointerCapture(event.pointerId)
    addPoints(event)
  }

  function handleMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (getRules().isDrawing(event.pointerId)) addPoints(event)
  }

  function handleUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (getRules().endStroke(event.pointerId, performance.now())) finishStroke()
  }

  return (
    <div
      ref={layer}
      className="ink-layer"
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    >
      <svg className="ink" aria-hidden="true">
        {strokes.map((stroke, i) => (
          <path key={i} d={stroke.path} />
        ))}
        <path ref={livePath} />
      </svg>
    </div>
  )
}
