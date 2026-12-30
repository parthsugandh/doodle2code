import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { createInputRules } from './inputRules'
import { toPagePoint } from './pagePoint'
import type { InkPoint } from './stroke'

type Handlers = {
  on?: boolean // off: leaves every touch alone
  others?: string[] // what else may do it: 'mouse' or 'touch'
  width?: number // how many units across the element is; without it, as many as on screen
  onStart?: () => void
  onPoints: (points: InkPoint[]) => void // a few at a time, in the element's own units
  onEnd: () => void
}

/**
 * Listens to the Pencil on one element, and to nothing else. It only reports where the
 * Pencil goes; whoever uses it decides whether that draws, erases or something else.
 * Spread `events` onto the element and give it `layer` as its ref.
 */
export function usePencil({ on = true, others, width, onStart, onPoints, onEnd }: Handlers) {
  // Refs hold values that change many times a second. Unlike state, changing
  // one doesn't make React redraw, which keeps the ink close to the Pencil.
  const rulesRef = useRef<ReturnType<typeof createInputRules> | null>(null)
  const layer = useRef<HTMLDivElement>(null)
  const active = useRef(false)

  // Cancelling touchmove tells Safari "this touch is ours". We do that for the Pencil
  // and a resting palm, which stops them scrolling. It also stops Scribble (Apple's
  // handwriting-to-text) swallowing quick strokes. Fingers are left to Safari.
  // React can't do this through onTouchMove: it listens in "passive" mode, where
  // cancelling is not allowed. See https://mikepk.com/2020/10/iOS-safari-scribble-bug/
  useEffect(() => {
    if (!on) return
    const element = layer.current
    const claim = (event: TouchEvent) => {
      const block = getRules().blocksScroll(event.touches, performance.now())
      if (block && event.cancelable) event.preventDefault()
    }
    element?.addEventListener('touchmove', claim, { passive: false })
    return () => element?.removeEventListener('touchmove', claim)
  }, [on])

  function getRules() {
    rulesRef.current ??= createInputRules()
    return rulesRef.current
  }

  function report(event: ReactPointerEvent<HTMLDivElement>) {
    // The Pencil reports more often than the screen redraws. The browser bundles
    // the extra points into one event; unpacking them keeps fast curves round.
    // Safari only offers this on https pages, so fall back to the event itself.
    const bundled = event.nativeEvent.getCoalescedEvents?.() ?? []
    const samples = bundled.length > 0 ? bundled : [event.nativeEvent]

    // Report where the Pencil is on the pad, not on the screen, so ink stays on its
    // spot after turning the iPad.
    const shown = event.currentTarget.getBoundingClientRect()
    onPoints(samples.map((s): InkPoint => [...toPagePoint(s, shown, width ?? shown.width), s.pressure]))
  }

  function end() {
    if (!active.current) return
    active.current = false
    onEnd()
  }

  function handleDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!getRules().startStroke(event.pointerId, event.pointerType, others)) return
    end() // only does something if the last stroke's end got lost
    active.current = true
    // Keep getting this Pencil's events even if it slides over a button.
    event.currentTarget.setPointerCapture(event.pointerId)
    onStart?.()
    report(event)
  }

  function handleMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (getRules().isDrawing(event.pointerId)) report(event)
  }

  function handleUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (getRules().endStroke(event.pointerId, performance.now())) end()
  }

  const events = {
    onPointerDown: handleDown,
    onPointerMove: handleMove,
    onPointerUp: handleUp,
    onPointerCancel: handleUp,
  }
  return { layer, events }
}
