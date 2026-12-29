import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { letGo, showAt } from '../page/sheet'
import { howMany } from './desk'
import { ZOOM } from './settings'

const CALM = 90 // ms; a bigger number is slower
const HELD = 16 // while your finger is on it, only the trembling goes
const REST = 180 // ms without moving before the rest of the app hears about it

/** Told on the page after every step, for what has to move along. */
export const ZOOMED = 'zoomed'

/** Which edge of the slide stays where on the screen, as far as the page can scroll. */
export type Hold = { side: 'top' | 'bottom'; y: number; held?: boolean }

/** The zoom you chose. The slide may still be on its way to it. */
export type Goal = { now: () => number; listen: (heard: () => void) => () => void }
export const useGoal = (goal: Goal) => useSyncExternalStore(goal.listen, goal.now)

/**
 * Lets the slide grow and shrink smoothly towards the zoom you chose. The buttons under it stay
 * where they are when there is something to scroll, or else the page would push them off the screen.
 *
 * On its way it only changes the page itself. React hears about it when another slide has to come
 * or go, and when it rests.
 */
export function useGlide(start: number, view: () => HTMLElement, onRest: (zoom: number) => void) {
  const [zoom, setZoom] = useState(start)
  const now = useRef(start)
  const target = useRef(start)
  const frame = useRef(0)
  const rest = useRef(0)
  const gliding = useRef(false)
  const calm = useRef(CALM)
  const spot = useRef<Hold>({ side: 'top', y: 0 })
  const listeners = useRef(new Set<() => void>())
  const tell = useRef(onRest)
  useEffect(() => {
    tell.current = onRest
  })
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      clearTimeout(rest.current)
    },
    [],
  )

  const [goal] = useState<Goal>(() => ({
    now: () => target.current,
    listen: (heard) => {
      listeners.current.add(heard)
      return () => void listeners.current.delete(heard)
    },
  }))

  const glideTo = useCallback(
    (next: number, hold?: Hold) => {
      const sheet = () => view().querySelector('.cell.open .page-frame')!
      target.current = next
      for (const heard of listeners.current) heard()
      // Tapped again while it is still on its way: hold on to the same place.
      if (hold || !frame.current) spot.current = hold ?? { side: 'bottom', y: sheet().getBoundingClientRect().bottom }
      calm.current = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : hold?.held ? HELD : CALM
      clearTimeout(rest.current)
      if (frame.current) return // on its way already
      gliding.current = true
      const page = view()
      page.dataset.gliding = ''
      let last = performance.now()

      const step = (time: number) => {
        const left = target.current - now.current
        const share = calm.current ? 1 - Math.exp(-Math.max(8, time - last) / calm.current) : 1
        last = time
        const done = Math.abs(left) < 0.002 || share === 1
        const before = howMany(now.current)
        now.current = done ? target.current : now.current + left * share
        showAt(page, now.current / ZOOM.most)
        if (howMany(now.current) !== before) flushSync(() => setZoom(now.current))
        page.dispatchEvent(new Event(ZOOMED))
        const { side, y } = spot.current
        page.scrollBy({ top: sheet().getBoundingClientRect()[side] - y, behavior: 'instant' })
        frame.current = done ? 0 : requestAnimationFrame(step)
        if (!done) return
        // The page only tells that it scrolled at the start of the next frame.
        requestAnimationFrame(() => (gliding.current = frame.current !== 0))
        rest.current = window.setTimeout(() => {
          flushSync(() => {
            setZoom(now.current)
            tell.current(now.current)
          })
          letGo(page)
          delete page.dataset.gliding
        }, REST)
      }
      frame.current = requestAnimationFrame(step)
    },
    [view],
  )
  return { zoom, goal, glideTo, gliding }
}
