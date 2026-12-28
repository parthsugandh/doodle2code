import { useEffect, type CSSProperties, type ReactNode } from 'react'

type Props = {
  title: string
  anchor: DOMRect // where the button it belongs to is on screen
  beside?: boolean // next to upright tools instead of above or below the button
  corner?: { left?: number; right?: number } // up in a corner instead, clear of the keyboard
  width: number
  action?: ReactNode // a button in the top right corner
  onClose: () => void
  children: ReactNode
}

const EDGE = 8
const GAP = 12
const TOP = 84 // under the row of slides
const SIDE = 96 // the room upright tools take up at the side of the screen

/** A small window that points at the button that opened it. Tap anywhere else to close it. */
export function Popover({ title, anchor, beside, corner, width, action, onClose, children }: Props) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    addEventListener('keydown', closeOnEscape)
    // Turning the iPad moves the buttons, so the window would point at the wrong one. The
    // on-screen keyboard also resizes the window, but it never changes the width.
    const startWidth = innerWidth
    const closeOnTurn = () => innerWidth !== startWidth && onClose()
    addEventListener('resize', closeOnTurn)
    return () => {
      removeEventListener('keydown', closeOnEscape)
      removeEventListener('resize', closeOnTurn)
    }
  }, [onClose])

  const x = anchor.left + anchor.width / 2
  const above = anchor.top > innerHeight / 2 // open towards the side with more room
  const left = Math.max(EDGE, Math.min(x - width / 2, innerWidth - width - EDGE))
  let place: CSSProperties
  if (corner) {
    place = { top: TOP, ...corner, maxHeight: innerHeight - TOP - EDGE }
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
      <div className="popover-backdrop" onPointerDown={onClose} />
      <div className="popover" role="dialog" aria-label={title} style={{ width, ...place }}>
        {!beside && !corner && (
          <span
            className={above ? 'popover-arrow below' : 'popover-arrow'}
            style={{ left: x - left }}
          />
        )}
        <div className="popover-content">
          <header>
            <h2>{title}</h2>
            {action}
          </header>
          {children}
        </div>
      </div>
    </>
  )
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
