import { useRef, type PointerEvent } from 'react'
import { ResizeIcon } from './icons'
import { pulledZoom, type Pull } from './pullZoom'
import type { Goal, Hold } from './useGlide'

type Props = { goal: Goal; onZoom: (zoom: number, hold: Hold) => void }

const CORNERS = ['top left', 'top right', 'bottom left', 'bottom right']

/**
 * An arrow on every corner of your slide: pull it out to see the slide bigger, push it in to see
 * it smaller. Minus and plus do the same for a keyboard, so these stay out of its way.
 */
export function Corners({ goal, onZoom }: Props) {
  const pull = useRef<(Pull & { x: number; y: number; edge: number }) | null>(null)

  function start(event: PointerEvent<HTMLElement>, corner: string) {
    event.currentTarget.setPointerCapture(event.pointerId)
    const slide = event.currentTarget.closest('.page-frame')!.getBoundingClientRect()
    const page = event.currentTarget.closest('.page-scroll')!
    const atTop = corner.startsWith('top')
    // With room to spare the slide grows to all sides. Without, its top stays and its bottom goes down.
    // Between others it goes anywhere, so then it works as if the opposite corner is pinned down.
    const roomy = page.scrollHeight <= page.clientHeight
    const many = page.querySelector('.board.many') !== null
    const across = many ? 1 : 0.5
    const down = many ? 1 : roomy ? 0.5 : atTop ? 0 : 1
    pull.current = {
      x: event.clientX,
      y: event.clientY,
      zoom: goal.now(),
      width: slide.width,
      height: slide.height,
      across: corner.endsWith('left') ? -across : across,
      down: atTop ? -down : down,
      edge: atTop ? slide.top : slide.bottom,
    }
  }

  function move(event: PointerEvent, corner: string) {
    const from = pull.current
    if (!from) return
    const [dx, dy] = [event.clientX - from.x, event.clientY - from.y]
    const side = corner.startsWith('top') ? 'top' : 'bottom'
    onZoom(pulledZoom(from, dx, dy), { side, y: from.edge + dy, held: true })
  }

  const end = () => (pull.current = null)

  return CORNERS.map((corner) => (
    <span
      key={corner}
      className={`corner ${corner}`}
      aria-hidden
      onPointerDown={(event) => start(event, corner)}
      onPointerMove={(event) => move(event, corner)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <ResizeIcon />
    </span>
  ))
}
