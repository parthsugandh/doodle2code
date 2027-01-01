import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { isNarrow } from '../studio/hands'

type Props = {
  title: string
  anchor: DOMRect // where the button it belongs to is on screen
  beside?: boolean // next to upright tools instead of above or below the button
  corner?: { left?: number; right?: number; below?: number } // up in a corner instead, clear of the keyboard and of what is below
  width: number
  height?: number // if this much fits below the button, it goes there, so that you see what you change above it
  overWebsite?: boolean // the finished website under it still scrolls
  onBack?: () => void // a button to go back, in the top left corner
  action?: ReactNode // a button in the top right corner
  onClose: () => void
  children: ReactNode
}

const SLOP = 10 // px a finger may slip and still be tapping
const EDGE = 8
const GAP = 12
const TOP = 84 // under the row of slides
const SIDE = 96 // the room upright tools take up at the side of the screen

/**
 * A small window that points at the button that opened it. Tap anywhere else to close it. One
 * opened from another window lies on top of that; there, the same button closes it again.
 */
export function Popover({ title, anchor, beside, corner, width, height, overWebsite, onBack, action, onClose, children }: Props) {
  const own = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (own.current !== [...document.querySelectorAll('.popover')].at(-1)) return // the one on top goes first
      event.preventDefault()
      onClose()
    }
    // The window under this one lies above the backdrop, so a tap on it has to be noticed here.
    const closeOnTapBelow = ({ target }: MouseEvent) => {
      if (!(target instanceof Element) || target.closest('[aria-expanded="true"]')) return // that button does it itself
      const other = target.closest('.popover')
      if (!other || !own.current || other === own.current) return
      if (other.compareDocumentPosition(own.current) & Node.DOCUMENT_POSITION_FOLLOWING) onClose()
    }
    addEventListener('keydown', closeOnEscape)
    document.addEventListener('click', closeOnTapBelow, { capture: true })
    // Turning the iPad moves the buttons, so the window would point at the wrong one. The
    // on-screen keyboard also resizes the window, but it never changes the width.
    const startWidth = innerWidth
    const closeOnTurn = () => innerWidth !== startWidth && onClose()
    addEventListener('resize', closeOnTurn)
    return () => {
      removeEventListener('keydown', closeOnEscape)
      document.removeEventListener('click', closeOnTapBelow, { capture: true })
      removeEventListener('resize', closeOnTurn)
    }
  }, [onClose])

  // Without a backdrop the website can scroll. A tap on it only closes the window, so it never opens a link too.
  useEffect(() => {
    if (!overWebsite) return
    const closeOnTapOutside = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || event.target.closest('.popover, [aria-expanded="true"], .tour')) return
      if (event.target.closest('.page-scroll')) {
        event.preventDefault()
        event.stopPropagation()
      }
      onClose()
    }
    document.addEventListener('click', closeOnTapOutside, { capture: true })
    return () => document.removeEventListener('click', closeOnTapOutside, { capture: true })
  }, [overWebsite, onClose])

  // Closing waits for the end of the tap. Any sooner, and the same tap would also land on
  // what is under the window, and let go of what you had chosen there.
  const down = useRef<[x: number, y: number]>([0, 0])

  const x = anchor.left + anchor.width / 2
  const fits = height !== undefined && anchor.bottom + GAP + height + EDGE <= innerHeight
  const above = !fits && anchor.top > innerHeight / 2 // open towards the side with more room
  const left = Math.max(EDGE, Math.min(x - width / 2, innerWidth - width - EDGE))
  const sheet = useSheet()
  let place: CSSProperties
  if (sheet) {
    place = sheet
  } else if (corner) {
    const { below = 0, ...side } = corner
    place = { top: TOP, ...side, maxHeight: innerHeight - TOP - EDGE - below }
  } else if (beside) {
    const room = SIDE + GAP
    place = { top: '50%', translate: '0 -50%', maxHeight: innerHeight - 2 * EDGE }
    if (x < innerWidth / 2) place.left = room
    else place.right = room
  } else if (above) {
    place = { left, bottom: innerHeight - anchor.top + GAP, maxHeight: anchor.top - GAP - EDGE }
  } else {
    place = { left, top: anchor.bottom + GAP, maxHeight: innerHeight - anchor.bottom - GAP - EDGE }
  }

  return (
    <>
      {!overWebsite && (
        <div
          className="popover-backdrop"
          onClick={onClose}
          onPointerDown={(event) => (down.current = [event.clientX, event.clientY])}
          // A swipe or a stroke never becomes a click.
          onPointerUp={(event) => {
            if (Math.hypot(event.clientX - down.current[0], event.clientY - down.current[1]) > SLOP) onClose()
          }}
          onPointerCancel={onClose}
        />
      )}
      <div ref={own} className="popover" role="dialog" aria-label={title} style={{ width, ...place }}>
        {!beside && !corner && !sheet && (
          <span
            className={above ? 'popover-arrow below' : 'popover-arrow'}
            style={{ left: x - left }}
          />
        )}
        <div className="popover-content">
          <header>
            {onBack && (
              <button type="button" className="popover-back" onClick={onBack}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 6l-6 6 6 6" />
                </svg>
                Back
              </button>
            )}
            <h2>{title}</h2>
            {action}
          </header>
          {children}
        </div>
      </div>
    </>
  )
}

/** On a phone it is a sheet at the bottom instead, that stays above the on-screen keyboard. */
function useSheet(): CSSProperties | null {
  const [, measure] = useState(0)
  useEffect(() => {
    const view = window.visualViewport
    const again = () => measure((n) => n + 1)
    view?.addEventListener('resize', again)
    view?.addEventListener('scroll', again)
    return () => {
      view?.removeEventListener('resize', again)
      view?.removeEventListener('scroll', again)
    }
  }, [])
  if (!isNarrow()) return null
  const { height, offsetTop } = window.visualViewport ?? { height: innerHeight, offsetTop: 0 }
  // Leaves the top free, so that you see what you are changing.
  const most = Math.max(height * 0.62, Math.min(300, height - 2 * EDGE))
  return { left: EDGE, right: EDGE, width: 'auto', bottom: innerHeight - offsetTop - height + EDGE, maxHeight: most }
}

/** A row of choices where exactly one is on. */
export function Segments<T extends string>(props: {
  label: string
  options: Record<T, string>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="segments" role="group" aria-label={props.label}>
      {(Object.keys(props.options) as T[]).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === props.value}
          onClick={() => props.onChange(key)}
        >
          {props.options[key]}
        </button>
      ))}
    </div>
  )
}
