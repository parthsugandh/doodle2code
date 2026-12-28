import { useRef, type PointerEvent } from 'react'

const MORE = 240 // page units that one tap adds
const TAP = 4

type Props = {
  height: number // of the slide now, in page units
  /** `gesture` is the same for one whole pull, so that it is one step to undo. */
  onStretch: (height: number, gesture?: string) => void
}

/** Under the slide: pull it down for more room, or tap it to add some. */
export function StretchHandle({ height, onStretch }: Props) {
  const pull = useRef<{ y: number; from: number; zoom: number; name: string } | null>(null)
  const pulled = useRef(false)

  function start(event: PointerEvent<HTMLButtonElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    pulled.current = false
    // What is on a slide can make it taller than it was set to, so measure it.
    const page = document.querySelector<HTMLElement>('.canvas')!
    const zoom = page.getBoundingClientRect().width / page.offsetWidth
    pull.current = { y: event.clientY, from: page.offsetHeight, zoom, name: `stretch ${event.timeStamp}` }
  }

  function move(event: PointerEvent) {
    if (!pull.current) return
    const { y, from, zoom, name } = pull.current
    const distance = event.clientY - y
    if (Math.abs(distance) > TAP) pulled.current = true
    if (pulled.current) onStretch(from + distance / zoom, name)
  }

  const end = () => (pull.current = null)

  return (
    <button
      type="button"
      className="stretch"
      aria-label="Make this slide taller"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onClick={() => !pulled.current && onStretch(height + MORE)}
    >
      <span className="stretch-grip" />
      Pull for more room
    </button>
  )
}
