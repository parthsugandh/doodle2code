import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { letGo, showAt } from '../page/sheet'
import { howMany } from './desk'
import { ZOOM } from './settings'

const CALM = 90 // ms; a bigger number is slower
const HELD = 45 // while your finger is on it, only the trembling goes
const SETTLE = 460 // ms for a slide that has to go somewhere else, because others came or went
const NEAR = 0.01 // this close to the zoom you chose, other slides may come
const REST = 180 // ms without moving before the rest of the app hears about it

/** Told on the page after every step, for what has to move along. */
export const ZOOMED = 'zoomed'

/** Which edge of the slide stays where on the screen, as far as the page can scroll. */
export type Hold = { side: 'top' | 'bottom'; y: number; held?: boolean }

/** The zoom you chose. The slide may still be on its way to it. */
export type Goal = { now: () => number; listen: (heard: () => void) => () => void }
export const useGoal = (goal: Goal) => useSyncExternalStore(goal.listen, goal.now)

/** From 1 to 0, with a gentle start and end. */
const easeOff = (part: number) => 1 - part ** 3 * (part * (part * 6 - 15) + 10)

/** How the slides lie on the desk: how many there are, how many in a row, and how tall what is under them is. */
function orderOf(board: HTMLElement): string {
  const tops = [...board.querySelectorAll<HTMLElement>('.cell')].map((cell) => cell.offsetTop)
  const under = board.querySelector<HTMLElement>('.cell.open .under')?.offsetHeight
  return `${tops.length} ${tops.filter((top) => top === tops[0]).length} ${under}`
}

const isColumn = (board: HTMLElement) => {
  const [first, second] = board.querySelectorAll<HTMLElement>('.cell')
  return !!second && first.offsetTop !== second.offsetTop
}

/**
 * Lets the slide grow and shrink smoothly towards the zoom you chose. The buttons under it stay
 * where they are when there is something to scroll, or else the page would push them off the screen.
 *
 * On its way it only changes the page itself. Slides around it leave as soon as they no longer fit,
 * but new ones only come once you let go. Otherwise they would push your slide away from your finger.
 */
export function useGlide(start: number, view: () => HTMLElement, onRest: (zoom: number) => void) {
  const [zoom, setZoom] = useState(start)
  const [many, setMany] = useState(howMany(start)) // slides on the desk
  const shown = useRef(many)
  const holding = useRef(false) // your finger is on it
  const now = useRef(start)
  const target = useRef(start)
  const frame = useRef(0)
  const rest = useRef(0)
  const gliding = useRef(false)
  const calm = useRef(CALM)
  const spot = useRef<Hold>({ side: 'top', y: 0 })
  const moved = useRef(0) // how far the desk is from its own place, so that nothing jumps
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
      holding.current = hold?.held ?? false
      clearTimeout(rest.current)
      if (frame.current) return // on its way already
      gliding.current = true
      const page = view()
      page.dataset.gliding = ''
      const board = page.querySelector<HTMLElement>('.board')!
      let last = performance.now()
      let order = orderOf(board)
      let seen = sheet().getBoundingClientRect().top // where the slide was in the last frame
      let away = moved.current // how far it was from its place when it set off to it
      let since = 0 // ms

      const step = (time: number) => {
        const left = target.current - now.current
        const past = Math.max(8, time - last)
        const share = calm.current ? 1 - Math.exp(-past / calm.current) : 1
        last = time
        const arrived = Math.abs(left) < 0.0005 || share === 1
        now.current = arrived ? target.current : now.current + left * share
        showAt(page, now.current / ZOOM.most)
        // Almost there and let go: the others can set off, while the last bit of the zoom fades out.
        const settles = !holding.current && Math.abs(target.current - now.current) < NEAR
        if (settles) delete board.dataset.column
        const fit = howMany(settles ? target.current : now.current)
        if (fit < shown.current || (settles && fit !== shown.current)) {
          shown.current = fit
          flushSync(() => {
            setMany(fit)
            setZoom(now.current)
          })
        }
        // Below each other they stay so, until you let go.
        if (!settles && isColumn(board)) board.dataset.column = ''

        // First scroll so that the edge you hold on to stays where it is.
        const rect = sheet().getBoundingClientRect()
        const { side, y } = spot.current
        const off = rect[side] - moved.current - y
        const from = page.scrollTop
        page.scrollBy({ top: off, behavior: 'instant' })
        const scrolled = page.scrollTop - from
        const top = rect.top - moved.current - scrolled
        // With more or fewer slides around it, the slide gets another place. It glides there from where it was.
        const next = orderOf(board)
        since += Math.min(past, 34) // making new slides takes a moment, and that is no reason to skip a part
        if (next !== order) [away, since] = [seen - top, 0]
        order = next
        if (since >= SETTLE || !calm.current) away = 0
        const apart = away * easeOff(since / SETTLE)
        // A page only scrolls in whole dots. The desk itself makes up for the rest.
        const dots = Math.abs(off - scrolled) <= 1 ? scrolled - off : 0
        moved.current = apart + dots
        board.style.translate = `0 ${moved.current}px`
        seen = top + moved.current
        page.dispatchEvent(new Event(ZOOMED))
        const done = arrived && away === 0
        frame.current = done ? 0 : requestAnimationFrame(step)
        if (!done) return
        // The page only tells that it scrolled at the start of the next frame.
        requestAnimationFrame(() => (gliding.current = frame.current !== 0))
        rest.current = window.setTimeout(() => {
          flushSync(() => {
            setZoom(now.current)
            if (!holding.current) tell.current(now.current)
          })
          letGo(page, now.current / ZOOM.most)
          moved.current = 0
          board.style.translate = ''
          delete page.dataset.gliding
        }, REST)
      }
      frame.current = requestAnimationFrame(step)
    },
    [view],
  )
  return { zoom, many, goal, glideTo, gliding }
}
