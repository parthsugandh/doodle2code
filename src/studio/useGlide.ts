import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { howMany } from './desk'

const HELD = 45 // ms; only the trembling of your finger goes
const REST = 180 // ms without moving before the rest of the app hears about it
const MOVE = { duration: 420, easing: 'cubic-bezier(0.3, 0.1, 0.1, 1)', id: 'glide' }
const ROUND = 20 // px on the screen, as in studio.css

/** Told on the page after every step, for what has to move along. */
export const ZOOMED = 'zoomed'

/** The point of the slide that stays where it is while you pull: 0 is left or top, 1 is right or bottom. */
export type Hold = { x: number; y: number }

/** The zoom you chose. The slide may still be on its way to it. */
export type Goal = { now: () => number; listen: (heard: () => void) => () => void }
export const useGoal = (goal: Goal) => useSyncExternalStore(goal.listen, goal.now)

/** Where the slides were, so that those that no longer fit can fade out there. */
export type Leaving = Map<string, { left: number; top: number; width: number; zoom: number }>
const NONE: Leaving = new Map()

const cellsOf = (page: HTMLElement) => [...page.querySelectorAll<HTMLElement>('.cell:not(.leaving)')]
const partOf = (cell: HTMLElement, part: string) => cell.querySelector<HTMLElement>(`:scope > ${part}`)!
const glides = (page: HTMLElement) => page.getAnimations({ subtree: true }).filter((a) => a.id === MOVE.id)

/** Puts everything where it is going. */
export const endGlide = (page: HTMLElement) => glides(page).forEach((glide) => glide.finish())

/** The arrows on the corners always look the same size. */
function counter(frame: HTMLElement, by: (corner: HTMLElement) => void) {
  for (const corner of frame.querySelectorAll<HTMLElement>(':scope > .corner')) by(corner)
}

/**
 * Lets the slide grow and shrink smoothly towards the zoom you chose.
 *
 * While you pull it, the slide is only stretched, like a photo you lifted off the desk. Nothing is
 * laid out again, and nothing else comes, goes or moves. Once you let go, or when you tap minus or
 * plus, everything gets its new place at once, and glides there from where it was.
 */
export function useGlide(start: number, view: () => HTMLElement, onRest: (zoom: number) => void) {
  const [zoom, setZoom] = useState(start)
  const [leaving, setLeaving] = useState(NONE)
  const laid = useRef(start) // the zoom everything is laid out for
  const now = useRef(start) // and the one you see
  const target = useRef(start)
  const hold = useRef<Hold | null>(null)
  const frame = useRef(0)
  const rest = useRef(0)
  const gliding = useRef(false)
  const spot = useRef<{ side: 'top' | 'bottom'; y: number }>({ side: 'bottom', y: 0 })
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

  const begin = useCallback((next: number) => {
    target.current = next
    for (const heard of listeners.current) heard()
    clearTimeout(rest.current)
    gliding.current = true
  }, [])

  /** Your finger pulls a corner. */
  const pullTo = useCallback(
    (next: number, held: Hold) => {
      const page = view()
      const isNew = !hold.current
      begin(next)
      hold.current = held
      if (isNew) {
        cancelAnimationFrame(frame.current)
        frame.current = 0
        endGlide(page)
        page.dataset.gliding = 'held'
      }
      if (frame.current) return // it follows already
      const calm = !matchMedia('(prefers-reduced-motion: reduce)').matches
      let last = performance.now()
      const step = (time: number) => {
        const left = target.current - now.current
        const share = calm ? 1 - Math.exp(-Math.max(8, time - last) / HELD) : 1
        last = time
        const arrived = Math.abs(left) < 0.0005 || share === 1
        now.current = arrived ? target.current : now.current + left * share
        lift(page, now.current / laid.current, held)
        page.dispatchEvent(new Event(ZOOMED))
        frame.current = arrived ? 0 : requestAnimationFrame(step)
      }
      frame.current = requestAnimationFrame(step)
    },
    [begin, view],
  )

  /** To this zoom, with every slide in its own place. */
  const glideTo = useCallback(
    (next: number) => {
      const page = view()
      const cells = cellsOf(page)
      const open = cells.find((cell) => cell.classList.contains('open'))!
      const pulled = hold.current
      cancelAnimationFrame(frame.current)

      // The buttons under the slide stay under your finger, also when you tap again while they move.
      const seen = partOf(open, '.page-frame').getBoundingClientRect()
      if (pulled) spot.current = pulled.y === 1 ? { side: 'bottom', y: seen.bottom } : { side: 'top', y: seen.top }
      else if (glides(page).length === 0) spot.current = { side: 'bottom', y: seen.bottom }
      const before = new Map(cells.map((cell) => [cell.dataset.slide!, placeOf(cell)]))
      const spots = new Map(
        cells.map((cell) => [
          cell.dataset.slide!,
          { left: cell.offsetLeft, top: cell.offsetTop, width: cell.offsetWidth, zoom: laid.current },
        ]),
      )

      const board = page.querySelector<HTMLElement>('.board')!
      const desk = board.getBoundingClientRect()

      begin(next)
      page.dataset.gliding = ''
      hold.current = null
      for (const glide of glides(page)) glide.cancel()
      letDown(open)
      const fewer = howMany(next) < howMany(laid.current)
      laid.current = now.current = next
      const calm = !matchMedia('(prefers-reduced-motion: reduce)').matches
      flushSync(() => {
        setZoom(next)
        setLeaving(calm && fewer ? spots : NONE)
      })
      const after = cellsOf(page)
      const { side, y } = spot.current
      // Without those that leave, or the page would be longer now than when they are gone, and jump back then.
      board.dataset.measuring = ''
      page.scrollTop += partOf(open, '.page-frame').getBoundingClientRect()[side] - y
      delete board.dataset.measuring
      // Slides that leave fade out where you saw them, also when the desk itself moved.
      const moved = board.getBoundingClientRect()
      board.style.setProperty('--left-behind', `${desk.left - moved.left}px ${desk.top - moved.top}px`)
      if (calm) for (const cell of after) glideFrom(before.get(cell.dataset.slide!), cell)

      // The first picture of slides that come takes the longest, so everything sets off after it.
      const all = glides(page)
      for (const glide of all) glide.pause()
      let wait = 2
      const step = () => {
        page.dispatchEvent(new Event(ZOOMED))
        if (wait > 0 && --wait === 0) for (const glide of all) if (glide.playState === 'paused') glide.play()
        frame.current = 0
        if (glides(page).length > 0) {
          frame.current = requestAnimationFrame(step)
          return
        }
        // The page only tells that it scrolled at the start of the next frame.
        requestAnimationFrame(() => (gliding.current = frame.current !== 0 || hold.current !== null))
        delete page.dataset.gliding
        setLeaving(NONE)
        rest.current = window.setTimeout(() => tell.current(target.current), REST)
      }
      frame.current = requestAnimationFrame(step)
    },
    [begin, view],
  )
  return { zoom, many: howMany(zoom), leaving, goal, pullTo, glideTo, gliding }
}

/** Shows the open slide this many times its size, without laying anything out again. */
function lift(page: HTMLElement, by: number, { x, y }: Hold) {
  const open = page.querySelector<HTMLElement>('.cell.open')!
  const [frame, under] = [partOf(open, '.page-frame'), partOf(open, '.under')]
  const { offsetWidth: width, offsetHeight: height } = frame
  frame.style.transformOrigin = `${x * 100}% ${y * 100}%`
  frame.style.transform = `scale(${by})`
  under.style.transform = `translate(${(0.5 - x) * width * (by - 1)}px, ${(1 - y) * height * (by - 1)}px)`
  counter(frame, (corner) => (corner.style.transform = `scale(${1 / by})`))
  // Its round corners would be stretched too. Painting them takes a moment, so only when you would see it.
  const round = ROUND / by
  if (Math.abs(round - (parseFloat(frame.style.borderRadius) || ROUND)) * by < 0.7) return
  frame.style.borderRadius = `${round}px`
  const ground = frame.querySelector<HTMLElement>('.canvas > .ground')
  if (ground) ground.style.borderRadius = `${round / Number(frame.style.getPropertyValue('--scale'))}px`
}

function letDown(open: HTMLElement) {
  const frame = partOf(open, '.page-frame')
  const ground = frame.querySelector<HTMLElement>('.canvas > .ground')
  for (const part of [frame, partOf(open, '.under'), ground]) {
    if (part) part.style.transform = part.style.transformOrigin = part.style.borderRadius = ''
  }
  counter(frame, (corner) => (corner.style.transform = ''))
}

function placeOf(cell: HTMLElement) {
  return {
    frame: partOf(cell, '.page-frame').getBoundingClientRect(),
    under: partOf(cell, '.under').getBoundingClientRect(),
  }
}

/** From where you saw it to where it is now. */
function glideFrom(from: ReturnType<typeof placeOf> | undefined, cell: HTMLElement) {
  if (!from) return // it is new, and studio.css lets it come in
  const to = placeOf(cell)
  const by = from.frame.width / to.frame.width
  const [right, down] = [from.frame.left - to.frame.left, from.frame.top - to.frame.top]
  if (Math.abs(by - 1) > 0.0005 || Math.hypot(right, down) > 0.3) {
    const frame = partOf(cell, '.page-frame')
    const start = `translate(${right}px, ${down}px) scale(${by})`
    frame.animate({ transform: [start, 'none'], transformOrigin: ['0 0', '0 0'] }, MOVE)
    counter(frame, (corner) => corner.animate({ transform: [`scale(${1 / by})`, 'none'] }, MOVE))
  }
  const across = from.under.left + from.under.width / 2 - to.under.left - to.under.width / 2
  const lower = from.under.top - to.under.top
  if (Math.hypot(across, lower) > 0.3) {
    partOf(cell, '.under').animate({ transform: [`translate(${across}px, ${lower}px)`, 'none'] }, MOVE)
  }
}
