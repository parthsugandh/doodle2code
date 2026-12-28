import { useEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { strokeToPath, type InkPoint } from '../ink/stroke'
import { usePencil } from '../ink/usePencil'
import { sizeOf, type Point } from '../shape/geometry'

const LIGHT = { color: '#0f2ef1', size: 7 }
const TAP = 8
const ECHO = 600 // ms in which Safari may still send the click that belongs to a Pencil tap

type Props = {
  circling: boolean
  onStart: () => void
  onCircle: (points: Point[]) => void // where on the screen
  children: ReactNode
}

/**
 * The slide and what floats above it, such as the logo. While you circle, the Pencil works
 * all over it, so that you can circle anything you see. Otherwise it does nothing.
 */
export function Stage({ circling, onStart, onCircle, children }: Props) {
  const points = useRef<InkPoint[]>([])
  const path = useRef<SVGPathElement>(null)
  const frame = useRef(0)
  const tapped = useRef({ x: 0, y: 0, time: -Infinity }) // the last Pencil tap

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const { layer, events } = usePencil({
    on: circling,
    onStart,
    onPoints(more) {
      points.current.push(...more)
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(() => {
        path.current?.setAttribute('d', strokeToPath(points.current, LIGHT.size, 0))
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
      const tile = isTap && document.elementFromPoint(...circle[0])?.closest<HTMLElement>('.slides button')
      if (tile) tile.click()
      onCircle(tile ? [] : circle)
    },
  })

  /** Takes the Pencil before anything under it does, apart from an open menu. */
  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'pen' || (event.target as Element).closest('.popover, .popover-backdrop')) return
    event.stopPropagation()
    events.onPointerDown(event)
  }

  /** Stops only that late click, in the same spot. Any other tap is yours. */
  function click(event: MouseEvent) {
    const { x, y, time } = tapped.current
    const near = Math.hypot(event.clientX - x, event.clientY - y) < 2 * TAP
    if (event.nativeEvent.isTrusted && near && performance.now() - time < ECHO) event.stopPropagation()
  }

  return (
    <div
      ref={layer}
      className={circling ? 'stage circling' : 'stage'}
      onPointerDownCapture={circling ? down : undefined}
      onPointerMove={circling ? events.onPointerMove : undefined}
      onPointerUp={circling ? events.onPointerUp : undefined}
      onPointerCancel={circling ? events.onPointerCancel : undefined}
      onClickCapture={click}
    >
      {children}
      <svg className="light" aria-hidden="true">
        <path ref={path} fill={LIGHT.color} />
      </svg>
    </div>
  )
}
