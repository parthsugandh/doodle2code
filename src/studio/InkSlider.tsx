import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { restingEdge, valueAt, wave, type Box } from './thickness'

const RAIL = wave(128, 40)
const SAMPLE = wave(76, 40, true) // the same curve, but equally thick all along
const GRAB = 26 // a touch this close to the bead, in screen pixels, is on it
const DECIDE = 5 // after moving this far, it is clear what you want. Less than SLOP in Palette.
const PAGE_WIDTH = 1024 // the same as in PageFrame

type Props = {
  label: string
  min: number
  max: number
  value: number
  color: string | null // null for the eraser
  upright: boolean
  onChange: (value: number) => void
  onSlide: () => void // this touch is for the slider, not for moving the tools
}

type Touch = { x: number; y: number; gap: number; onBead: boolean; box: Box }

/**
 * Sets the thickness on a line of ink that swells from thin to thick. While you drag, a
 * bubble shows the line at its real size.
 */
export function InkSlider({ label, min, max, value, color, upright, onChange, onSlide }: Props) {
  // While you drag, the new value stays in here. The rest of the app only hears about it
  // when you let go, so nothing else has to be drawn again in the meantime.
  const [held, setHeld] = useState<{ value: number; box: Box } | null>(null)
  const touch = useRef<Touch | null>(null)

  const now = held?.value ?? value
  const share = (now - min) / (max - min)
  const ink = color ?? '#8b90a0'

  function along(event: PointerEvent, box: Box) {
    return upright ? (box.bottom - event.clientY) / box.height : (event.clientX - box.left) / box.width
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    if (held) return
    const box = event.currentTarget.getBoundingClientRect()
    const gap = share - along(event, box)
    const onBead = Math.abs(gap) * (upright ? box.height : box.width) < GRAB
    touch.current = { x: event.clientX, y: event.clientY, gap, onBead, box }
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const t = touch.current
    if (!t) return
    if (!held) {
      const dx = Math.abs(event.clientX - t.x)
      const dy = Math.abs(event.clientY - t.y)
      if (Math.hypot(dx, dy) < DECIDE) return
      // Pushing the bead along the line slides it. Anything else is picking up the tools.
      if (!t.onBead || (upright ? dx > dy : dy > dx)) {
        touch.current = null
        return
      }
      event.currentTarget.setPointerCapture(event.pointerId)
      onSlide()
    }
    setHeld({ value: valueAt(along(event, t.box) + t.gap, min, max), box: t.box })
  }

  function up(event: PointerEvent<HTMLDivElement>) {
    const t = touch.current
    touch.current = null
    if (held) onChange(held.value)
    // A tap on the line sends the bead there.
    else if (t && !t.onBead && event.type === 'pointerup') {
      onChange(valueAt(along(event, t.box), min, max))
    }
    setHeld(null)
  }

  function press(event: KeyboardEvent) {
    const steps: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    onChange(Math.min(max, Math.max(min, value + step)))
  }

  return (
    <div
      className={held ? 'ink-slider held' : 'ink-slider'}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation={upright ? 'vertical' : 'horizontal'}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(now)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={press}
    >
      <div className="ink-rail">
        <svg viewBox="0 0 128 40" preserveAspectRatio="none" aria-hidden="true">
          <path className="rail-empty" d={RAIL} />
          <path
            className="rail-ink"
            d={RAIL}
            fill={ink}
            style={{ clipPath: `inset(-4px ${(1 - share) * 100}% -4px -4px)` }}
          />
        </svg>
        {/* As wide as the rail, so moving it by 40% puts the bead 40% of the way along. */}
        <span className="bead-place" style={{ transform: `translateX(${share * 100}%)` }}>
          <span className="bead">
            <span style={{ background: ink, transform: `scale(${0.28 + share * 0.72})` }} />
          </span>
        </span>
      </div>
      {held &&
        createPortal(
          <Bubble box={held.box} share={share} upright={upright} size={now} color={color} />,
          document.querySelector('.studio') ?? document.body,
        )}
    </div>
  )
}

function Bubble(props: { box: Box; share: number; upright: boolean; size: number; color: string | null }) {
  const { box, share, upright, color } = props
  const edge = restingEdge(box, upright, { width: innerWidth, height: innerHeight })
  const x = upright ? (box.left + box.right) / 2 : box.left + box.width * share
  const y = upright ? box.bottom - box.height * share : (box.top + box.bottom) / 2
  const size = (props.size * innerWidth) / PAGE_WIDTH // as big as it will be on the page

  return (
    <div className="ink-bubble-place" style={{ transform: `translate3d(${x}px, ${y}px, 0)` }}>
      <div className={`ink-bubble from-${edge}`}>
        {color ? (
          <svg width="76" height="40" aria-hidden="true">
            <path className="sample-edge" d={SAMPLE} strokeWidth={size + 1.5} />
            <path d={SAMPLE} stroke={color} strokeWidth={size} />
          </svg>
        ) : (
          <span className="rubber" style={{ width: size, height: size }} />
        )}
      </div>
    </div>
  )
}
