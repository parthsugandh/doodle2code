import { useRef, type PointerEvent } from 'react'
import { ResizeIcon } from './icons'
import { caught, pulledZoom, type Pull } from './pullZoom'
import { endGlide, type Goal, type Hold } from './useGlide'

type Props = { goal: Goal; onPull: (zoom: number, hold: Hold) => void; onLetGo: (zoom: number) => void }

const CORNERS = ['top left', 'top right', 'bottom left', 'bottom right']

/**
 * An arrow on every corner of your slide: pull it out to see the slide bigger, push it in to see
 * it smaller. Minus and plus do the same for a keyboard, so these stay out of its way.
 */
export function Corners({ goal, onPull, onLetGo }: Props) {
  const pull = useRef<(Pull & { x: number; y: number; hold: Hold; moved: boolean }) | null>(null)

  function start(event: PointerEvent<HTMLElement>, corner: string) {
    event.currentTarget.setPointerCapture(event.pointerId)
    const page = event.currentTarget.closest<HTMLElement>('.page-scroll')!
    endGlide(page)
    const slide = event.currentTarget.closest('.page-frame')!.getBoundingClientRect()
    const atTop = corner.startsWith('top')
    // With room to spare the slide grows to all sides. Without, the opposite edge stays where it is.
    // Between others the opposite corner does.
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
      hold: { x: across < 1 ? 0.5 : corner.endsWith('left') ? 1 : 0, y: down < 1 ? 0.5 : atTop ? 1 : 0 },
      moved: false,
    }
  }

  function move(event: PointerEvent) {
    const from = pull.current
    if (!from) return
    const [dx, dy] = [event.clientX - from.x, event.clientY - from.y]
    from.moved = true
    onPull(caught(goal.now(), pulledZoom(from, dx, dy)), from.hold)
  }

  function end() {
    if (pull.current?.moved) onLetGo(goal.now())
    pull.current = null
  }

  return CORNERS.map((corner) => (
    <span
      key={corner}
      className={`corner ${corner}`}
      aria-hidden
      onPointerDown={(event) => start(event, corner)}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <ResizeIcon />
    </span>
  ))
}
