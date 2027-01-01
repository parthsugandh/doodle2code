import { useEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { strokeToPath, type InkPoint } from '../ink/stroke'
import { usePencil } from '../ink/usePencil'
import { sizeOf, type Point } from '../shape/geometry'

const LIGHT = { color: '#0f2ef1', size: 7 }
const CONTROLS = '.slides, .glass, .under, .pull-corner, button:not(.thing-body), input'
const TAP = 8
const ECHO = 600 // ms in which Safari may still send the click that belongs to a Pencil tap

type Props = {
  circling: boolean
  dotted: boolean // the line you draw, so that you notice which tool you hold
  others: string[] // besides the Pencil: 'mouse' or 'touch'
  onStart: () => void
  onCircle: (points: Point[]) => void // where on the screen
  children: ReactNode
}

/**
 * The slide and what floats above it, such as the logo. While you circle, the Pencil works
 * all over it, so that you can circle anything you see. Otherwise it does nothing.
 */
export function Stage({ circling, dotted, others, onStart, onCircle, children }: Props) {
  const points = useRef<InkPoint[]>([])
  const path = useRef<SVGPathElement>(null)
  const frame = useRef(0)
  const tapped = useRef({ x: 0, y: 0, time: -Infinity }) // the last Pencil tap

  const circled = useRef(-Infinity) // when you last put dots around something

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const { layer, events } = usePencil({
    on: circling,
    others,
    onStart,
    onPoints(more) {
      points.current.push(...more)
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(() => {
        const line = dotted ? `M${points.current.map(([x, y]) => `${x} ${y}`).join('L')}` : strokeToPath(points.current, LIGHT.size, 0)
        path.current?.setAttribute('d', line)
      })
    },
    onEnd() {
      cancelAnimationFrame(frame.current)
      path.current?.setAttribute('d', '')
      const circle = points.current.map(([x, y]): Point => [x, y])
      points.current = []
      // A tap on a slide in the row above still opens that slide.
      const isTap = sizeOf(circle) < TAP
      if (isTap) tapped.current = { x: circle[0][0], y: circle[0][1], time: performance.now() }
      if (!circling) return onCircle([])
      const tile = isTap && document.elementFromPoint(...circle[0])?.closest<HTMLElement>('.slides button')
      if (tile) tile.click()
      if ((dotted || others.length > 0) && !tile) circled.current = performance.now()
      onCircle(tile ? [] : circle)
    },
    onCancel() {
      cancelAnimationFrame(frame.current)
      path.current?.setAttribute('d', '')
      points.current = []
      onCircle([])
    },
  })

  /** Takes the Pencil before anything under it does, apart from an open menu. */
  function down(event: PointerEvent<HTMLDivElement>) {
    const on = event.target as Element
    if (on.closest('.popover, .popover-backdrop')) return
    // A mouse or a finger has no other tool to press the buttons with.
    if (event.pointerType !== 'pen' && (event.button > 0 || !others.includes(event.pointerType) || on.closest(CONTROLS))) return
    event.stopPropagation()
    events.onPointerDown(event)
  }

  /** Stops only that late click, in the same spot. Any other tap is yours. */
  function click(event: MouseEvent) {
    // What you circled is not something you pressed.
    if (event.nativeEvent.isTrusted && performance.now() - circled.current < ECHO) return event.stopPropagation()
    const { x, y, time } = tapped.current
    const near = Math.hypot(event.clientX - x, event.clientY - y) < 2 * TAP
    if (event.nativeEvent.isTrusted && near && performance.now() - time < ECHO) event.stopPropagation()
  }

  return (
    <div
      ref={layer}
      className={circling ? 'stage circling' : 'stage'}
      onPointerDownCapture={circling ? down : undefined}
      // These stay on: a circle you are still drawing has to end, also when the screen changed meanwhile.
      onPointerMove={events.onPointerMove}
      onPointerUp={events.onPointerUp}
      onPointerCancel={events.onPointerCancel}
      onClickCapture={click}
    >
      {children}
      <svg className="light" aria-hidden="true">
        <path ref={path} className={dotted ? 'dots' : undefined} fill={dotted ? 'none' : LIGHT.color} />
      </svg>
    </div>
  )
}
