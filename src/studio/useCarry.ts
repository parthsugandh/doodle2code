import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'

const SLOP = 6
const STEADY = 24 // move this far before the shape may change again, so it never flickers
const CATCH_UP = 80 // ms; how gently it glides under your finger when picked up

type Drag<Spot> = {
  pointerId: number
  x: number // where the finger is now
  y: number
  startX: number
  startY: number
  from: Element
  gapX: number // from the finger to the middle of what you carry, when picked up
  gapY: number
  pickedUp: number
  turnedX: number // where the shape last changed
  turnedY: number
  to: Spot | null // null until it has really moved
  frame: number
}

type Options<Spot> = {
  restAt: (carriedTo: Spot | null) => [x: number, y: number] // where its middle belongs
  spotAt: (x: number, y: number) => Spot
  onLand: (to: Spot) => void
  onTap?: () => void
  onPickUp?: () => void
  picksUp?: (dx: number, dy: number, from: Element, byMouse: boolean) => boolean // or is this move for something else?
  whole?: boolean // it is one big button now
}

/**
 * Something that floats and that you can pick up and carry to another side of the screen: the
 * tools and the row of slides. `mover` is a point that says where its middle is.
 */
export function useCarry<Spot extends string>(options: Options<Spot>) {
  const { restAt, spotAt, onLand, onTap, onPickUp, picksUp, whole } = options
  const mover = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag<Spot> | null>(null)
  const dragged = useRef(false)
  const [carriedTo, setCarriedTo] = useState<Spot | null>(null)
  const [restX, restY] = restAt(carriedTo)
  // Start in place, instead of gliding in from the corner of the screen.
  const [opening] = useState({ transform: `translate3d(${restX}px, ${restY}px, 0)` })

  // At rest, CSS glides it to its place. While you carry it, `follow` below moves it instead,
  // without React and without CSS, so nothing sits between it and your finger.
  useLayoutEffect(() => {
    if (carriedTo === null) place(restX, restY)
  }, [carriedTo, restX, restY])

  useEffect(() => () => cancelAnimationFrame(drag.current?.frame ?? 0), [])

  function place(x: number, y: number) {
    if (mover.current) mover.current.style.transform = `translate3d(${x}px, ${y}px, 0)`
  }

  /** Runs once per screen refresh while you carry it. */
  function follow(now: number) {
    const d = drag.current
    if (!d) return
    // You pick it up anywhere. That gap to the middle melts away smoothly; what is left is
    // exactly where your finger is.
    const left = Math.exp(-(now - d.pickedUp) / CATCH_UP)
    place(d.x + d.gapX * left, d.y + d.gapY * left)
    d.frame = requestAnimationFrame(follow)
  }

  function down(event: PointerEvent<HTMLElement>) {
    const { clientX: x, clientY: y, pointerId } = event
    if (drag.current && drag.current.pointerId !== pointerId) return // a second finger
    dragged.current = false
    drag.current = {
      pointerId,
      from: event.target as Element,
      ...{ x, y, startX: x, startY: y, turnedX: x, turnedY: y },
      ...{ gapX: 0, gapY: 0, pickedUp: 0, to: null, frame: 0 },
    }
    // You can pick it up even by a button. Until you move it is still a tap, so the button
    // holds on to the touch; otherwise it would never be pressed.
    const control = !whole && (event.target as Element).closest('button, [role=slider]')
    const holder = control || event.currentTarget
    holder.setPointerCapture(pointerId)
  }

  function move(event: PointerEvent<HTMLElement>) {
    const d = drag.current
    if (!d || d.pointerId !== event.pointerId || !event.buttons) return
    d.x = event.clientX
    d.y = event.clientY
    const to = spotAt(d.x, d.y)

    if (d.to === null) {
      const [dx, dy] = [d.x - d.startX, d.y - d.startY]
      if (Math.hypot(dx, dy) <= SLOP || (picksUp && !picksUp(dx, dy, d.from, event.pointerType === 'mouse'))) return
      // From here on, every move is ours, even when a quick flick leaves it behind.
      event.currentTarget.setPointerCapture(event.pointerId)
      dragged.current = true
      onPickUp?.()
      // Start from where it is right now, even if it was still gliding.
      const box = event.currentTarget.getBoundingClientRect()
      d.gapX = box.left + box.width / 2 - d.x
      d.gapY = box.top + box.height / 2 - d.y
      d.pickedUp = performance.now()
      if (mover.current) mover.current.style.transition = 'none'
      follow(d.pickedUp)
    } else if (to === d.to || Math.hypot(d.x - d.turnedX, d.y - d.turnedY) < STEADY) {
      return
    }
    // Only a new shape needs React. That happens a few times per drag, not on every move.
    Object.assign(d, { to, turnedX: d.x, turnedY: d.y })
    setCarriedTo(to)
  }

  function up(event: PointerEvent<HTMLElement>) {
    const d = drag.current
    if (!d || d.pointerId !== event.pointerId) return
    cancelAnimationFrame(d.frame)
    drag.current = null
    if (mover.current) mover.current.style.transition = ''
    if (d.to) onLand(d.to)
    else if (event.type === 'pointerup') onTap?.()
    setCarriedTo(null)
  }

  return {
    mover,
    opening,
    carriedTo,
    isCarrying: () => Boolean(drag.current?.to),
    /** This touch turned out to be for something else. */
    letGo: () => (drag.current = null),
    events: {
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: up,
      onPointerCancel: up,
      onClickCapture: (event: MouseEvent) => {
        // Letting go after a drag must not also press the button you held it by.
        if (dragged.current && event.detail > 0) event.stopPropagation()
      },
    },
  }
}
