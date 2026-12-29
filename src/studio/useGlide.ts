import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

const CALM = 90 // ms; a bigger number is slower
const HELD = 16 // while your finger is on it, only the trembling goes

/** Which edge of the slide stays where on the screen, as far as the page can scroll. */
export type Hold = { side: 'top' | 'bottom'; y: number; held?: boolean }

/**
 * Lets the slide grow and shrink smoothly towards the zoom you chose. The buttons under it stay
 * where they are when there is something to scroll, or else the page would push them off the screen.
 */
export function useGlide(goal: number, view: () => HTMLElement) {
  const [zoom, setZoom] = useState(goal)
  const [rested, setRested] = useState(goal) // for what only has to know where it ends
  const now = useRef(goal)
  const target = useRef(goal)
  const frame = useRef(0)
  const gliding = useRef(false)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const calm = useRef(CALM)
  const spot = useRef<Hold>({ side: 'top', y: 0 })

  const glideTo = useCallback(
    (next: number, hold?: Hold) => {
      const sheet = () => view().querySelector('.cell.open .page-frame')!
      target.current = next
      // Tapped again while it is still on its way: hold on to the same place.
      if (hold || !frame.current) spot.current = hold ?? { side: 'bottom', y: sheet().getBoundingClientRect().bottom }
      calm.current = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : hold?.held ? HELD : CALM
      if (frame.current) return // on its way already
      gliding.current = true
      const page = view()
      let last = performance.now()

      const step = (time: number) => {
        const left = target.current - now.current
        const share = calm.current ? 1 - Math.exp(-Math.max(8, time - last) / calm.current) : 1
        last = time
        const done = Math.abs(left) < 0.002 || share === 1
        now.current = done ? target.current : now.current + left * share
        flushSync(() => {
          setZoom(now.current)
          if (done) setRested(now.current)
        })
        const { side, y } = spot.current
        page.scrollBy({ top: sheet().getBoundingClientRect()[side] - y, behavior: 'instant' })
        frame.current = done ? 0 : requestAnimationFrame(step)
        // The page only tells that it scrolled at the start of the next frame.
        if (done) requestAnimationFrame(() => (gliding.current = frame.current !== 0))
      }
      frame.current = requestAnimationFrame(step)
    },
    [view],
  )
  return { zoom, rested, glideTo, gliding }
}
