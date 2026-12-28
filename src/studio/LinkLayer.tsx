import { useEffect, useRef, useState } from 'react'
import { BlankPage } from '../page/BlankPage'
import { SamplePage } from '../page/SamplePage'
import type { PageSection } from '../page/sections'
import type { Point } from '../shape/geometry'
import { arrowPath } from './arrow'
import { HOME, MOST_PAGES, placesIn, splitPlace, type Page } from './site'

/** Where you took hold of the arrow. Without a pointer, it was opened by a keyboard. */
export type Pull = { thingId: number; x: number; y: number; pointerId: number | null }

type Props = {
  pull: Pull
  pages: Page[]
  currentPage: string
  goesTo: string | null
  onLink: (place: string | null) => void
  onLinkNew: () => void
  onClose: () => void
}

const NEW = 'new'
const NOWHERE = 'nowhere'
const TAP = 8
const LANDING = 280 // ms to see the arrow land before it all goes away

/**
 * Pull an arrow out of a button and drop it on a picture of where it should go. The
 * pictures come to you, because the real place is often far down the page or on another.
 */
export function LinkLayer(props: Props) {
  const { pull, pages, currentPage, goesTo, onClose } = props
  const line = useRef<SVGGElement>(null)
  const [over, setOver] = useState<string | null>(null)
  const [landed, setLanded] = useState(false)

  function choose(place: string) {
    if (place === NEW) props.onLinkNew()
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
      const { line: path, head } = arrowPath(points)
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

  const places = placesIn(pages).filter((p) => p.id !== currentPage)
  const side = pull.x > innerWidth / 2 ? 'left' : 'right' // where the button is not

  const card = (id: string, name: string, picture: React.ReactNode, index: number) => (
    <button
      key={id}
      type="button"
      className={`place${over === id ? ' over' : ''}${over === id && landed ? ' landed' : ''}`}
      data-place={id}
      aria-current={goesTo === id || undefined}
      style={{ animationDelay: `${index * 35}ms` }}
      onClick={() => choose(id)}
    >
      <span className="place-picture">{picture}</span>
      <span className="place-name">{name}</span>
    </button>
  )

  return (
    <div className="link-layer" role="dialog" aria-label="Where should it go?">
      {/* On pointer down, not on click: the tap that opened this still has its click to come. */}
      <div className="link-backdrop" onPointerDown={onClose} />
      <div className={`places on-${side}`}>
        {places.map(({ id, name }, i) => card(id, name, <Miniature place={id} name={name} />, i))}
        {pages.length < MOST_PAGES &&
          card(NEW, 'New page', <span className="place-new">+</span>, places.length)}
        {goesTo && card(NOWHERE, 'Remove link', <span className="place-new">×</span>, places.length + 1)}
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

/** The real page, drawn very small. */
function Miniature({ place, name }: { place: string; name: string }) {
  const { page, section } = splitPlace(place)
  return (
    <span className="miniature" inert>
      {page === HOME ? <SamplePage only={(section as PageSection) ?? 'top'} /> : <BlankPage name={name} />}
    </span>
  )
}
