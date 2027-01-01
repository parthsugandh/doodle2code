import { memo, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import { LinkArrowIcon, TurnIcon } from './icons'
import { isNarrow } from './hands'
import type { Pull } from './LinkLayer'
import { LinkTo } from './LinkTo'
import { stretches, stretchFrom } from './readyShapes'
import { turnBy, turnsItself } from './solids'
import { ThingLook } from './ThingLook'
import { kindOf, placeOf, resize, type Thing } from './things'
import { answerOf, answers, answerStyle, feelOf } from './touch'
import { Ripple } from './Ripple'
import { usePress } from './usePress'

type Props = {
  thing: Thing
  chosen: boolean
  still?: boolean // a mouse or a finger draws on it, instead of moving it
  drawing: boolean // the Pencil is busy, so nothing may get in its way
  trying: boolean // a visitor's view: buttons work, and nothing can be moved
  onChoose: (id: number, byPencil?: boolean) => void
  /** `gesture` is the same for one whole drag, so that it is one step to undo. */
  onChange: (thing: Thing, gesture: string) => void
  linkName: string | null // where it goes, in words
  onGo: (slide: string) => void
  onPull: (pull: Pull) => void // starts an arrow from here
}

const PAGE_WIDTH = 1024 // the same as in PageFrame
const DEGREE = 1.6 // screen pixels you pull to turn it by one degree
const ARROWS: Record<string, [right: number, down: number]> = {
  ArrowUp: [0, -10],
  ArrowDown: [0, 10],
  ArrowLeft: [-10, 0],
  ArrowRight: [10, 0],
}
const SLOP = 5 // a finger may slip this far, in screen pixels, and still be tapping

/** Real HTML: a button is a <button>, and the ink is SVG inside it. */
export const ThingView = memo(function ThingView(props: Props) {
  const { thing, chosen, still, drawing, trying, onChoose, onChange, linkName, onGo, onPull } = props
  const drag = useRef<{ x: number; y: number; from: Thing; zoom: number; name: string } | null>(null)
  const dragged = useRef(false)
  const byPencil = useRef(false)
  // A new key makes React build the element again, which plays its animation again.
  const [plays, setPlays] = useState(0)

  const kind = kindOf(thing)
  const place = placeOf(thing)

  const canPress = answers(thing)
  const answer = useMemo(() => (canPress ? answerOf(thing) : undefined), [canPress, thing])
  const feel = feelOf(thing)
  const { ripple, press, release } = usePress(feel === 'ripple')

  function tap(event: MouseEvent<HTMLElement>) {
    if (dragged.current) return
    // The keyboard and VoiceOver press it without a finger.
    if (canPress && event.detail === 0) {
      press(event.currentTarget)
      release(event.currentTarget)
    }
    if (thing.motion !== 'none') setPlays((n) => n + 1)
    if (!trying) onChoose(thing.id, byPencil.current)
  }

  // The Pencil always draws, so only a finger or a mouse can move things.
  const pick = (event: PointerEvent<HTMLElement>) => startDrag(event, still)
  function startDrag(event: PointerEvent<HTMLElement>, stays = false) {
    dragged.current = false
    byPencil.current = event.pointerType === 'pen'
    if (canPress) press(event.currentTarget, event)
    if (trying || !chosen || stays || event.pointerType === 'pen') return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const page = event.currentTarget.closest<HTMLElement>('.canvas')!
    const zoom = page.getBoundingClientRect().width / page.offsetWidth
    const { clientX: x, clientY: y } = event
    drag.current = { x, y, from: thing, zoom, name: `drag ${event.timeStamp}` }
  }

  function moveTo(event: PointerEvent, change: (from: Thing, dx: number, dy: number) => Thing) {
    if (!drag.current) return
    const { x, y, from, zoom, name } = drag.current
    const [dx, dy] = [event.clientX - x, event.clientY - y]
    if (Math.hypot(dx, dy) > SLOP) dragged.current = true
    // Moving it is not pressing it, and you want to see its own color then.
    if (dragged.current) release(event.currentTarget as HTMLElement)
    if (dragged.current) onChange(change(from, dx / zoom, dy / zoom), name)
  }

  const endDrag = (event: PointerEvent) => {
    drag.current = null
    release(event.currentTarget as HTMLElement)
  }

  const ownMotion = turnsItself(thing)
  const moving = (
    <span
      key={ownMotion && trying ? thing.motion : `${thing.motion} ${plays}`}
      className={`motion motion-${ownMotion ? 'none' : thing.motion}`}
    >
      <ThingLook thing={thing} answer={answer} plays={trying ? 'always' : plays > 0 ? 'once' : undefined} drawsItself={thing.motion === 'draw'} />
    </span>
  )

  const look = (
    <>
      {moving}
      {feel === 'ripple' && canPress && <Ripple thing={thing} circle={ripple} />}
    </>
  )

  /** Leans towards the finger, as if it were a card held in the middle. */
  function lean(event: PointerEvent<HTMLElement>) {
    if (!trying || thing.solid || thing.motion !== 'tilt') return
    const box = event.currentTarget.getBoundingClientRect()
    const across = (event.clientX - box.left) / box.width - 0.5
    const down = (event.clientY - box.top) / box.height - 0.5
    event.currentTarget.style.setProperty('--turn', `${(across * 44).toFixed(1)}deg`)
    event.currentTarget.style.setProperty('--lean', `${(down * -44).toFixed(1)}deg`)
  }
  function straighten(event: PointerEvent<HTMLElement>) {
    event.currentTarget.style.removeProperty('--turn')
    event.currentTarget.style.removeProperty('--lean')
    delete event.currentTarget.dataset.over
    release(event.currentTarget)
  }

  const events = {
    onClick: tap,
    onPointerDown: pick,
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      lean(event)
      moveTo(event, (from, dx, dy) => ({ ...from, x: from.x + dx, y: from.y + dy }))
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    // A mouse, or a Pencil held above the screen. Safari's own :hover also stays on after a tap.
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      if (trying && canPress && event.pointerType !== 'touch') event.currentTarget.dataset.over = ''
    },
    onPointerLeave: straighten,
    ...(answer && { 'data-feel': feel, style: answerStyle(answer) }),
  }

  return (
    <div
      className={`thing thing-${kind}${chosen && !trying ? ' chosen' : ''}`}
      data-thing={thing.id}
      data-linked={thing.goesTo ? '' : undefined}
      style={{ left: place.left, top: place.top, width: place.width, height: place.height }}
    >
      {trying && thing.goesTo ? (
        <LinkTo className="thing-body" goesTo={thing.goesTo} onGo={onGo} {...events}>
          {look}
        </LinkTo>
      ) : kind === 'button' || thing.goesTo ? (
        <button type="button" className="thing-body" {...events}>
          {look}
        </button>
      ) : (
        <div className="thing-body" {...events}>
          {look}
        </div>
      )}
      {chosen && !drawing && !trying && kind !== 'box' && (
        <button
          type="button"
          className={linkName === null ? 'link-handle' : 'link-handle linked'}
          aria-label={linkName === null ? 'Link to…' : `Goes to ${linkName}`}
          style={handleSide(place, linkName !== null)}
          onPointerDown={(event) => {
            event.stopPropagation() // this is not ink, even from the Pencil
            // Capturing keeps the moves coming, wherever the arrow is pulled.
            event.currentTarget.setPointerCapture(event.pointerId)
            const { clientX: x, clientY: y, pointerId } = event
            onPull({ from: { thing: thing.id }, x, y, pointerId })
          }}
          onClick={(event) => {
            // The keyboard and VoiceOver press it without a pointer.
            if (event.detail > 0) return
            const box = event.currentTarget.getBoundingClientRect()
            onPull({ from: { thing: thing.id }, x: box.x, y: box.y, pointerId: null })
          }}
        >
          <LinkArrowIcon />
          {linkName !== null && <span>{linkName}</span>}
        </button>
      )}
      {chosen && !drawing && !trying && thing.solid && (
        <button
          type="button"
          className="turn-handle"
          aria-label="Turn it"
          onPointerDown={(event) => {
            byPencil.current = false
            event.stopPropagation() // this is not ink, even from the Pencil
            event.currentTarget.setPointerCapture(event.pointerId)
            const { clientX: x, clientY: y } = event
            drag.current = { x, y, from: thing, zoom: DEGREE, name: `turn ${event.timeStamp}` }
          }}
          onPointerMove={(event) => moveTo(event, (from, dx, dy) => turnBy(from, dx, dy))}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(event) => {
            const by = ARROWS[event.key]
            if (!by) return
            event.preventDefault()
            event.stopPropagation()
            onChange(turnBy(thing, ...by), `turn ${thing.id}`)
          }}
        >
          <TurnIcon />
        </button>
      )}
      {chosen && !trying && (
        <span
          className="resize"
          onPointerDown={(event) => startDrag(event)}
          onPointerMove={(event) =>
            moveTo(event, (from, dx, dy) => {
              if (stretches(from)) return stretchFrom(from, dx, dy)
              const box = placeOf(from)
              const grown = (dx * box.width + dy * box.height) / (box.width ** 2 + box.height ** 2)
              return resize(from, from.scale * (1 + grown))
            })
          }
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        />
      )}
    </div>
  )
})

/** The arrow's handle sits to the right of a thing, or to its left near the page's edge. */
function handleSide({ left, width }: { left: number; width: number }, linked: boolean): CSSProperties {
  // On a phone the page is so small that the handle is shown twice as big, a little further away.
  const room = isNarrow() ? (linked ? 440 : 160) : linked ? 200 : 60
  const fitsRight = left + width + room < PAGE_WIDTH
  if (fitsRight || left < room) return { left: Math.min(width + 18, PAGE_WIDTH - room - left) }
  return { right: width + 18 }
}
