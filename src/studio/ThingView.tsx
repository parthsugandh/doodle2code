import { memo, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { arrivalOf } from '../motion/arrivals'
import type { Way } from '../motion/arrive.js'
import { travel } from '../motion/route.js'
import { routeText } from '../motion/routes'
import { TurnIcon } from './icons'
import { LinkTo } from './LinkTo'
import { stretches, stretchFrom } from './readyShapes'
import { turnBy, turnsItself } from './solids'
import { ThingLook } from './ThingLook'
import { kindOf, placeOf, resize, spin, turnOf, type Thing } from './things'
import { answerOf, answers, answerStyle, feelOf } from './touch'
import { Ripple } from './Ripple'
import { usePress } from './usePress'

type Props = {
  thing: Thing
  chosen: boolean
  still?: boolean // a mouse or a finger draws on it, instead of moving it
  drawing: boolean // the Pencil is busy, so nothing may get in its way
  trying: boolean // a visitor's view: buttons work, and nothing can be moved
  arrives?: Way // and it comes into view this way
  onChoose: (id: number, byPencil?: boolean) => void
  /** `gesture` is the same for one whole drag, so that it is one step to undo. */
  onChange: (thing: Thing, gesture: string) => void
  onGo: (slide: string) => void
}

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
  const { thing, chosen, still, drawing, trying, arrives, onChoose, onChange, onGo } = props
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

  // While you make it, it goes along its path once, each time you change that path.
  const { route } = thing
  const own = useRef<HTMLDivElement>(null)
  const shownRoute = useRef(route)
  useEffect(() => {
    if (shownRoute.current === route) return
    shownRoute.current = route
    if (trying || !route || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const move = travel(own.current!.querySelector('.thing-body')!, routeText(route), route.loops ? 1 : 2)
    return () => move.cancel()
  }, [route, trying])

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
  const folds = trying && thing.content?.type === 'text' && thing.content.folds
  const moving = (
    <span
      key={ownMotion && trying ? thing.motion : `${thing.motion} ${plays}`}
      className={`motion motion-${ownMotion ? 'none' : thing.motion}`}
    >
      <ThingLook thing={thing} answer={answer} finished={trying} plays={trying ? 'always' : plays > 0 ? 'once' : undefined} drawsItself={thing.motion === 'draw' || arrivalOf(thing) === 'draw'} />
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

  /** In the flat, it follows your finger around its own middle. */
  function turnTo(from: Thing, event: PointerEvent, dx: number, dy: number): Thing {
    const { left, top, width, height } = own.current!.getBoundingClientRect() // its middle stays when it turns
    const [x, y] = [event.clientX - left - width / 2, event.clientY - top - height / 2]
    const turned = Math.atan2(y, x) - Math.atan2(y - dy, x - dx)
    return spin(from, (from.turn ?? 0) + (turned * 180) / Math.PI)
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
      ref={own}
      className={`thing thing-${kind}${chosen && !trying ? ' chosen' : ''}`}
      data-thing={thing.id}
      data-arrives={arrives}
      data-route={trying && route ? routeText(route) : undefined}
      data-linked={thing.goesTo ? '' : undefined}
      style={{ left: place.left, top: place.top, width: place.width, height: place.height, rotate: turnOf(thing) }}
    >
      {chosen && !trying && route && (
        <svg className="route" aria-hidden="true">
          <path d={`M${route.points.map(([x, y]) => `${x + place.width / 2} ${y + place.height / 2}`).join('L')}`} />
        </svg>
      )}
      {trying && thing.goesTo && !folds ? (
        <LinkTo className="thing-body" goesTo={thing.goesTo} onGo={onGo} {...events}>
          {look}
        </LinkTo>
      ) : (kind === 'button' || thing.goesTo) && !folds ? (
        <button type="button" className="thing-body" {...events}>
          {look}
        </button>
      ) : (
        <div className="thing-body" {...events}>
          {look}
        </div>
      )}
      {chosen && !drawing && !trying && (
        <button
          type="button"
          className="turn-handle"
          aria-label="Turn it"
          onPointerDown={(event) => {
            byPencil.current = false
            event.stopPropagation() // this is not ink, even from the Pencil
            event.currentTarget.setPointerCapture(event.pointerId)
            const { clientX: x, clientY: y } = event
            drag.current = { x, y, from: thing, zoom: thing.solid ? DEGREE : 1, name: `turn ${event.timeStamp}` }
          }}
          onPointerMove={(event) => moveTo(event, (from, dx, dy) => (from.solid ? turnBy(from, dx, dy) : turnTo(from, event, dx, dy)))}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(event) => {
            const by = ARROWS[event.key]
            if (!by) return
            event.preventDefault()
            event.stopPropagation()
            onChange(thing.solid ? turnBy(thing, ...by) : spin(thing, (thing.turn ?? 0) + (by[0] + by[1]) / 2), `turn ${thing.id}`)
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
