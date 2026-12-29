import { useRef, type PointerEvent } from 'react'
import { ResizeIcon } from './icons'
import { caught, pulledZoom, type Pull } from './pullZoom'
import type { Goal, Hold } from './useGlide'

type Props = { goal: Goal; onZoom: (zoom: number, hold: Hold) => void }

const stays = (corner: string) => (corner.startsWith('top') ? 'bottom' : 'top')
const CORNERS = ['top left', 'top right', 'bottom left', 'bottom right']

/**
 * An arrow on every corner of your slide: pull it out to see the slide bigger, push it in to see
 * it smaller. Minus and plus do the same for a keyboard, so these stay out of its way.
 */
export function Corners({ goal, onZoom }: Props) {
  const pull = useRef<(Pull & { x: number; y: number; edge: number; moved: boolean }) | null>(null)

  function start(event: PointerEvent<HTMLElement>, corner: string) {
    event.currentTarget.setPointerCapture(event.pointerId)
    const slide = event.currentTarget.closest('.page-frame')!.getBoundingClientRect()
    const page = event.currentTarget.closest('.page-scroll')!
    const atTop = corner.startsWith('top')
    // With room to spare the slide grows to all sides. Without, the opposite edge stays where it is.
    // Between others it goes anywhere, so then it works as if the opposite corner is pinned down.
    const roomy = page.scrollHeight <= page.clientHeight
    const many = page.querySelector('.board.many') !== null
    const across = many ? 1 : 0.5
    const down = many || !roomy ? 1 : 0.5
    pull.current = {
      x: event.clientX,
      y: event.clientY,
      zoom: goal.now(),
      width: slide.width,
      height: slide.height,
      across: corner.endsWith('left') ? -across : across,
      down: atTop ? -down : down,
      edge: atTop ? slide.bottom : slide.top,
      moved: false,
    }
  }

  function move(event: PointerEvent, corner: string) {
    const from = pull.current
    if (!from) return
    const [dx, dy] = [event.clientX - from.x, event.clientY - from.y]
    from.moved = true
    // It holds on to the edge that stays, not to your finger, because a finger is never still.
    onZoom(caught(goal.now(), pulledZoom(from, dx, dy)), { side: stays(corner), y: from.edge, held: true })
  }

  function end(corner: string) {
    const from = pull.current
    pull.current = null
    if (from?.moved) onZoom(goal.now(), { side: stays(corner), y: from.edge })
  }

  return CORNERS.map((corner) => (
    <span
      key={corner}
      className={`corner ${corner}`}
      aria-hidden
      onPointerDown={(event) => start(event, corner)}
      onPointerMove={(event) => move(event, corner)}
      onPointerUp={() => end(corner)}
      onPointerCancel={() => end(corner)}
    >
      <ResizeIcon />
    </span>
  ))
}
