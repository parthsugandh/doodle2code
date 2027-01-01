import { useEffect, useLayoutEffect, useRef } from 'react'
import { COLOR, SHAPES } from '../mosaic/shapes'
import { placeCard, type Box, type Step } from './tutorial'
import './tutorial.css'

/** Asks someone who is here for the first time. */
export function TutorialOffer({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  useEscape(onNo)
  return (
    <div className="tutorial-offer">
      <section ref={focusOn} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="tutorial-offer">
        <svg viewBox="0 0 340 100" aria-hidden="true">
          <path d={SHAPES.arch} fill={COLOR.sky} />
          <path d={SHAPES.flower} fill={COLOR.rose} />
          <path d={SHAPES.star} fill={COLOR.sun} />
        </svg>
        <h2 id="tutorial-offer">New here?</h2>
        <p>See how everything works. It takes about two minutes, and you can run it again from the home page.</p>
        <button type="button" className="tutorial-next" onClick={onYes}>
          Show me
        </button>
        <button type="button" className="tutorial-back" onClick={onNo}>
          Not now
        </button>
      </section>
    </div>
  )
}

type Props = {
  steps: Step[]
  at: number
  next: string // what its button says
  onGo: (to: number) => void // one past the last step means that you are done
  onClose: () => void
}

const INSIDE = 6 // px; the ring never touches the side of the screen
const AROUND = 6
const TOGETHER = ['.thing-menu', '.canvas .thing.chosen', '.link-handle']

/** Lights up one part of the real app at a time. Everything still works, so you can try it right away. */
export function Tutorial({ steps, at, next, onGo, onClose }: Props) {
  const ring = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLElement>(null)
  const { title, text, target, needs } = steps[at]
  useEscape(onClose)
  useEffect(() => focusOn(card.current), [])

  // What it lies around can move: a slide glides in, a menu opens, the iPad turns. So it looks every frame.
  const now = useRef<(Box & { round: number; x: number; y: number }) | null>(null)
  useLayoutEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    const follow = () => {
      frame = requestAnimationFrame(follow)
      const found = find(target)
      if (!found || !ring.current || !card.current) return
      const tools = find(['.palette'])?.box
      // Tools along the bottom keep their place. At a side they are no floor.
      const floor = tools && tools.top > innerHeight / 2 && tools.width > tools.height && !target.includes('.palette') ? tools.top : innerHeight
      const size = { width: card.current.offsetWidth, height: card.current.offsetHeight }
      // What you chose, its menu and its arrow belong together, so the card lies on none of them.
      const tall = needs === 'thing' ? [found.box, ...TOGETHER.flatMap((name) => find([name])?.box ?? [])] : [found.box]
      const top = Math.min(...tall.map((box) => box.top))
      const height = Math.max(...tall.map((box) => box.top + box.height)) - top
      const spot = placeCard({ ...found.box, top, height }, size, { width: innerWidth, height: innerHeight }, floor)
      const goal = { ...found.box, round: found.round, x: spot.left, y: spot.top }
      const from = now.current
      const share = from && !calm ? 0.2 : 1
      const to = { ...goal }
      if (from) for (const key of Object.keys(goal) as (keyof typeof goal)[]) {
        const left = goal[key] - from[key]
        to[key] = Math.abs(left) < 0.3 ? goal[key] : from[key] + left * share
      }
      now.current = to
      const { style } = ring.current
      style.transform = `translate(${to.left}px, ${to.top}px)`
      style.width = `${to.width}px`
      style.height = `${to.height}px`
      style.borderRadius = `${to.round}px`
      card.current.style.transform = `translate(${to.x}px, ${to.y}px)`
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [target, needs])

  return (
    <div className="tutorial">
      <div ref={ring} className="tutorial-ring" />
      <section ref={card} className="tutorial-card" tabIndex={-1} role="dialog" aria-label="Tutorial">
        <progress max={steps.length} value={at + 1} aria-label={`Step ${at + 1} of ${steps.length}`} />
        <button type="button" className="tutorial-close" aria-label="Close the tutorial" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <div key={at} className="tutorial-words" aria-live="polite">
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <footer>
          {at > 0 && (
            <button type="button" className="tutorial-back" onClick={() => onGo(at - 1)}>
              Back
            </button>
          )}
          <button type="button" className="tutorial-next" onClick={() => onGo(at + 1)}>
            {next}
          </button>
        </footer>
      </section>
    </div>
  )
}

/** The first of these that is on the screen, with a little room around it. */
function find(target: string[]): { box: Box; round: number } | null {
  for (const name of target) {
    const element = document.querySelector(`.studio ${name}`)
    if (!element?.checkVisibility({ visibilityProperty: true })) continue
    const rect = element.getBoundingClientRect()
    const left = Math.max(INSIDE, rect.left - AROUND)
    const top = Math.max(INSIDE, rect.top - AROUND)
    const width = Math.min(innerWidth - INSIDE, rect.right + AROUND) - left
    const height = Math.min(innerHeight - INSIDE, rect.bottom + AROUND) - top
    if (rect.width < 1 || width < 20 || height < 20) continue
    const own = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 8
    return { box: { left, top, width, height }, round: Math.min(own + AROUND, width / 2, height / 2) }
  }
  return null
}

/** A keyboard and VoiceOver go on from here. */
function focusOn(element: HTMLElement | null) {
  element?.focus({ preventScroll: true })
}

/** Escape closes it, but a window that lies on top goes first. */
function useEscape(onClose: () => void) {
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  }, [onClose])
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('.popover, .reshape')) close.current()
    }
    addEventListener('keydown', press)
    return () => removeEventListener('keydown', press)
  }, [])
}
