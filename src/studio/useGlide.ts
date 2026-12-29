import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

const CALM = 90 // ms; a bigger number is slower
const HELD = 16 // while your finger is on it, only the trembling goes

/**
 * Lets the slide grow and shrink smoothly towards the zoom you chose. What is halfway down
 * the screen stays there, and at the top you stay at the top.
 */
export function useGlide(goal: number, view: () => HTMLElement) {
  const [zoom, setZoom] = useState(goal)
  const [rested, setRested] = useState(goal) // for what only has to know where it ends
  const now = useRef(goal)
  const target = useRef(goal)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const calm = useRef(CALM)

  const glideTo = useCallback(
    (next: number, held = false) => {
      target.current = next
      calm.current = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : held ? HELD : CALM
      if (frame.current) return // on its way already
      const page = view()
      const sheet = page.querySelector('.page-frame')!
      const y = page.scrollTop > 0 ? page.clientHeight / 2 : 0
      const first = sheet.getBoundingClientRect()
      // Which spot of the slide has to stay there. Always measured from this one, so nothing drifts.
      const down = (y - first.top) / first.width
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
        const box = sheet.getBoundingClientRect()
        if (y) page.scrollBy({ top: box.top + down * box.width - y, behavior: 'instant' })
        frame.current = done ? 0 : requestAnimationFrame(step)
      }
      frame.current = requestAnimationFrame(step)
    },
    [view],
  )
  return { zoom, rested, glideTo, gliding: frame }
}
