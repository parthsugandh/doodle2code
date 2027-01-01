import { useEffect, useRef, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { createHandFeel } from './handFeel'
import { createInputRules } from './inputRules'
import { toPagePoint } from './pagePoint'
import type { InkPoint } from './stroke'

const SLOP = 4 // px a mouse or a finger may slip and still be tapping
const ECHO = 400 // ms in which the browser may still send the click that belongs to a stroke

type Handlers = {
  on?: boolean // off: leaves every touch alone
  others?: string[] // what else may do it: 'mouse' or 'touch'
  taps?: boolean // a mouse or a finger that does not move presses what is under it instead
  width?: number // how many units across the element is; without it, as many as on screen
  onStart?: () => void
  onPoints: (points: InkPoint[]) => void // a few at a time, in the element's own units
  onEnd: () => void
  onCancel?: () => void // it was no stroke after all, so leave no trace of it
}

/**
 * Listens to the Pencil on one element, and to a mouse or a finger when `others` allows that. It only reports where the
 * Pencil goes; whoever uses it decides whether that draws, erases or something else.
 * Spread `events` onto the element and give it `layer` as its ref.
 */
export function usePencil({ on = true, others, taps, width, onStart, onPoints, onEnd, onCancel }: Handlers) {
  // Refs hold values that change many times a second. Unlike state, changing
  // one doesn't make React redraw, which keeps the ink close to the Pencil.
  const rulesRef = useRef<ReturnType<typeof createInputRules> | null>(null)
  const layer = useRef<HTMLDivElement>(null)
  const active = useRef(false)
  const feel = useRef<ReturnType<typeof createHandFeel> | null>(null) // while it is not the Pencil
  const waiting = useRef<{ x: number; y: number; points: InkPoint[] } | null>(null) // a tap, or the start of a line
  const ended = useRef(-Infinity) // the last line by mouse or finger

  const cancelNow = useRef(() => {})
  useEffect(() => {
    cancelNow.current = cancel
  })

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
    // The second finger may land anywhere, also next to this element.
    const scroll = (event: TouchEvent) => getRules().isScrolling(event.touches.length, performance.now()) && cancelNow.current()
    element?.addEventListener('touchmove', claim, { passive: false })
    document.addEventListener('touchstart', scroll, { capture: true, passive: true })
    return () => {
      element?.removeEventListener('touchmove', claim)
      document.removeEventListener('touchstart', scroll, { capture: true })
    }
  }, [on])

  function getRules() {
    rulesRef.current ??= createInputRules()
    return rulesRef.current
  }

  function pointsOf(event: ReactPointerEvent<HTMLDivElement>) {
    // The Pencil reports more often than the screen redraws. The browser bundles
    // the extra points into one event; unpacking them keeps fast curves round.
    // Safari only offers this on https pages, so fall back to the event itself.
    const bundled = event.nativeEvent.getCoalescedEvents?.() ?? []
    const samples = bundled.length > 0 ? bundled : [event.nativeEvent]

    // Report where the Pencil is on the pad, not on the screen, so ink stays on its
    // spot after turning the iPad.
    const shown = event.currentTarget.getBoundingClientRect()
    return samples.map((s): InkPoint => {
      const pressure = feel.current?.(s.clientX, s.clientY, s.timeStamp) ?? s.pressure
      return [...toPagePoint(s, shown, width ?? shown.width), pressure]
    })
  }

  function end() {
    if (!active.current) return
    active.current = false
    onEnd()
  }

  function cancel() {
    waiting.current = null
    if (!active.current) return
    active.current = false
    onCancel?.()
  }

  function begin(event: ReactPointerEvent<HTMLDivElement>, points: InkPoint[]) {
    active.current = true
    // Keep getting this Pencil's events even if it slides over a button.
    event.currentTarget.setPointerCapture(event.pointerId)
    onStart?.()
    onPoints(points)
  }

  function handleDown(event: ReactPointerEvent<HTMLDivElement>) {
    const byHand = event.pointerType !== 'pen'
    if (byHand && event.button > 0) return
    if (!getRules().startStroke(event.pointerId, event.pointerType, others, performance.now())) return
    if (feel.current && !byHand) cancel() // that was the palm, just before the Pencil
    end() // only does something if the last stroke's end got lost
    feel.current = byHand ? createHandFeel() : null
    const points = pointsOf(event)
    if (byHand && taps) waiting.current = { x: event.clientX, y: event.clientY, points }
    else begin(event, points)
  }

  function handleMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!getRules().isDrawing(event.pointerId)) return
    const points = pointsOf(event)
    const start = waiting.current
    if (!start) return active.current ? onPoints(points) : undefined
    if (event.pointerType === 'mouse' && event.buttons === 0) return cancel() // let go somewhere else
    start.points.push(...points)
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) <= SLOP) return
    waiting.current = null
    begin(event, start.points)
  }

  function handleUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!getRules().endStroke(event.pointerId, performance.now())) return
    if (waiting.current) return cancel() // a tap; the click that follows does the rest
    if (feel.current) ended.current = performance.now()
    end()
  }

  /** Drawing over something is not pressing it. */
  function handleClick(event: MouseEvent) {
    if (!event.nativeEvent.isTrusted || performance.now() - ended.current > ECHO) return
    ended.current = -Infinity
    event.stopPropagation()
    event.preventDefault()
  }

  const events = {
    onPointerDown: handleDown,
    onPointerMove: handleMove,
    onPointerUp: handleUp,
    onPointerCancel: handleUp,
    onClickCapture: handleClick,
  }
  return { layer, events }
}
