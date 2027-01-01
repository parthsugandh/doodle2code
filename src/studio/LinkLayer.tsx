import { useEffect, useRef, useState } from 'react'
import type { Point } from '../shape/geometry'
import { arrowPath } from './arrow'
import { WebIcon } from './icons'
import type { LinkFrom } from './links'
import { MOST_SLIDES, type Site } from './site'
import { SlidePicture } from './SlidePicture'

/** Where you took hold of the arrow. Without a pointer, it was opened by a keyboard. */
export type Pull = {
  from: LinkFrom
  x: number
  y: number
  pointerId: number | null
  tail?: Point // where the arrow starts, when that is not under your finger
}

type Props = {
  pull: Pull
  site: Site
  current: string | null // leaves this slide out, because you are already there
  goesTo: string | null
  onLink: (place: string | null) => void
  onLinkNew: () => void
  onWeb: () => void // a web address instead
  onClose: () => void
}

const NEW = 'new'
const NOWHERE = 'nowhere'
const WEB = 'web'
const TAP = 8
const LANDING = 280 // ms to see the arrow land before it all goes away

/** One curve that hangs a little, from one place to another. */
const bow = (from: Point, to: Point): Point[] => [
  from,
  [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + Math.abs(to[0] - from[0]) * 0.14],
  to,
]

/**
 * Pull an arrow out of a button and drop it on a picture of where it should go. The
 * pictures come to you, because the real place is on another slide.
 */
export function LinkLayer(props: Props) {
  const { pull, site, current, goesTo, onClose } = props
  const line = useRef<SVGGElement>(null)
  const [over, setOver] = useState<string | null>(null)
  const [landed, setLanded] = useState(false)
  // The tap that opened this still has its click to come, and a picture can appear right under that finger.
  const touched = useRef(pull.pointerId === null)

  function choose(place: string) {
    if (place === NEW) props.onLinkNew()
    else if (place === WEB) props.onWeb()
    else props.onLink(place === NOWHERE ? null : place)
  }

  // The finger or Pencil went down on the button's handle, outside this layer. Its moves
  // still pass through the window, so listen there.
  const latest = useRef(choose)
  useEffect(() => {
    latest.current = choose
  })
  useEffect(() => {
    if (pull.pointerId === null) return
    const start: Point = [pull.x, pull.y]
    let points = [start]
    let frame = 0
    let timer = 0

    const placeAt = (x: number, y: number) =>
      document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-place]')?.dataset.place ?? null
    const draw = () => {
      const { line: path, head } = arrowPath(pull.tail ? bow(pull.tail, points.at(-1)!) : points)
      line.current?.querySelectorAll('path').forEach((p) => p.setAttribute('d', path + head))
    }
    const move = (event: PointerEvent) => {
      if (event.pointerId !== pull.pointerId) return
      points.push([event.clientX, event.clientY])
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(draw)
      setOver(placeAt(event.clientX, event.clientY))
    }
    const up = (event: PointerEvent) => {
      if (event.pointerId !== pull.pointerId) return
      stop()
      const far = Math.hypot(event.clientX - pull.x, event.clientY - pull.y) > TAP
      const place = far && event.type === 'pointerup' ? placeAt(event.clientX, event.clientY) : null
      if (place) {
        setLanded(true)
        timer = window.setTimeout(() => latest.current(place), LANDING)
        return
      }
      // A tap, or a miss: the pictures stay, so that you can tap one instead.
      points = [start]
      cancelAnimationFrame(frame)
      line.current?.querySelectorAll('path').forEach((p) => p.setAttribute('d', ''))
      setOver(null)
    }
    const stop = () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
    return () => {
      stop()
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [pull])

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    addEventListener('keydown', closeOnEscape)
    return () => removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  const places = site.slides.filter((s) => s.id !== current)
  const side = (pull.tail?.[0] ?? pull.x) > innerWidth / 2 ? 'left' : 'right' // where the button is not

  const card = (id: string, name: string, picture: React.ReactNode, index: number) => (
    <button
      key={id}
      type="button"
      className={`place${over === id ? ' over' : ''}${over === id && landed ? ' landed' : ''}`}
      data-place={id}
      aria-current={goesTo === id || undefined}
      style={{ animationDelay: `${index * 35}ms` }}
      onClick={(event) => (touched.current || event.detail === 0) && choose(id)}
    >
      <span className="place-picture">{picture}</span>
      <span className="place-name">{name}</span>
    </button>
  )

  return (
    <div
      className="link-layer"
      role="dialog"
      aria-label="Where should it go?"
      onPointerDownCapture={() => {
        touched.current = true
      }}
    >
      {/* On pointer down, not on click: the tap that opened this still has its click to come. */}
      <div className="link-backdrop" onPointerDown={onClose} />
      <div className={`places on-${side}${places.length > 8 ? ' many' : ''}`}>
        {places.map((slide, i) =>
          card(
            slide.id,
            slide.name || 'Untitled',
            <SlidePicture slide={slide} things={site.things} />,
            i,
          ),
        )}
        {site.slides.length < MOST_SLIDES &&
          card(NEW, 'New page', <span className="place-new">+</span>, places.length)}
        {card(WEB, 'Web address', <span className="place-new"><WebIcon /></span>, places.length + 1)}
        {goesTo && card(NOWHERE, 'Remove link', <span className="place-new">×</span>, places.length + 2)}
      </div>
      <svg className="link-arrow" aria-hidden="true">
        <g ref={line}>
          <path className="link-arrow-edge" />
          <path />
        </g>
      </svg>
    </div>
  )
}
