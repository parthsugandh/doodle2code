import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { isPencilTouch } from './isPencilTouch'
import { createPointerRouter } from './pointerRouter'
import { strokeToPath, type InkPoint } from './stroke'
import './InkLayer.css'

export type Stroke = {
  points: InkPoint[] // what the Pencil did, kept so step 2 can clean it up
  path: string // what we draw on screen
}

type Props = {
  strokes: Stroke[]
  onStroke: (stroke: Stroke) => void
  onScroll: (by: number) => void
}

/** A see-through sheet over the page. The Pencil draws on it; a finger scrolls. */
export function InkLayer({ strokes, onStroke, onScroll }: Props) {
  // Refs hold values that change many times a second. Unlike state, changing
  // one doesn't make React redraw, which keeps the ink close to the Pencil.
  const router = useRef<ReturnType<typeof createPointerRouter> | null>(null)
  const livePoints = useRef<InkPoint[]>([])
  const livePath = useRef<SVGPathElement>(null)
  const frame = useRef(0)
  const layer = useRef<HTMLDivElement>(null)

  // On iPad, Scribble (Apple's handwriting-to-text) can swallow quick Pencil strokes
  // before we hear about them. Cancelling touchmove makes Safari leave them to us.
  // React can't do this through onTouchMove: it listens in "passive" mode, where
  // cancelling is not allowed. Fingers are left alone: cancelling theirs as well made
  // scrolling rough. See https://mikepk.com/2020/10/iOS-safari-scribble-bug/
  useEffect(() => {
    const element = layer.current
    const cancel = (event: TouchEvent) => {
      if (isPencilTouch(event.touches)) event.preventDefault()
    }
    element?.addEventListener('touchmove', cancel, { passive: false })
    return () => element?.removeEventListener('touchmove', cancel)
  }, [])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function getRouter() {
    router.current ??= createPointerRouter()
    return router.current
  }

  function addPoints(event: ReactPointerEvent<HTMLDivElement>) {
    // The Pencil reports more often than the screen redraws. The browser bundles
    // the extra points into one event; unpacking them keeps fast curves round.
    // Safari only offers this on https pages, so fall back to the event itself.
    const bundled = event.nativeEvent.getCoalescedEvents?.() ?? []
    const samples = bundled.length > 0 ? bundled : [event.nativeEvent]

    // Measure from the layer's corner, not the screen's, so ink stays on its
    // spot of the page after scrolling.
    const corner = event.currentTarget.getBoundingClientRect()
    for (const s of samples) {
      livePoints.current.push([s.clientX - corner.left, s.clientY - corner.top, s.pressure])
    }

    // However many events arrive, draw at most once per screen refresh.
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      livePath.current?.setAttribute('d', strokeToPath(livePoints.current, false))
    })
  }

  function finishStroke() {
    cancelAnimationFrame(frame.current)
    livePath.current?.setAttribute('d', '')
    const points = livePoints.current
    livePoints.current = []
    if (points.length > 0) onStroke({ points, path: strokeToPath(points, true) })
  }

  function handleDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (getRouter().down(infoFrom(event)).do !== 'draw') return
    finishStroke() // only does something if the last stroke's end got lost
    // Keep getting this Pencil's events even if it slides over the button.
    event.currentTarget.setPointerCapture(event.pointerId)
    addPoints(event)
  }

  function handleMove(event: ReactPointerEvent<HTMLDivElement>) {
    const action = getRouter().move(infoFrom(event))
    if (action.do === 'draw') addPoints(event)
    if (action.do === 'scroll') onScroll(action.by)
  }

  function handleUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (getRouter().up(infoFrom(event)).do === 'finish') finishStroke()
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

function infoFrom(event: ReactPointerEvent) {
  return { id: event.pointerId, type: event.pointerType, y: event.clientY }
}
