import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { hidden, placeCard, type Box, type Side } from './place'
import { keepStop } from './record'
import { goesOn, SECTIONS, stepsFor, type About, type Scene, type Step } from './steps'
import './tour.css'

/** What the tour can ask of the app: put a scene on the screen. */
export type Stage = {
  set: (scene: Scene) => boolean // false when there is nothing on the screen to show it on
  tap: (x: number, y: number) => void
  photo?: File // a picture to pick for you, where a step needs one
}

type Props = {
  about: About
  from: string | null // the step where you stopped last time
  stage: Stage
  changes: unknown // the website; a new one means that you did something
  onEnd: (stoppedAt: string | null) => void // null once you have seen all of it
}

const AROUND = 6 // px of light around what a step is about
const EDGE = 6 // px; the light never touches the side of the screen
const WAIT = 2400 // ms for a button to show up before the tour gives up on it
const SETTLE = 320 // ms for what a press opened to glide in
const TRIES = 3 // times it puts a step back on the screen when what it is about went away

type Lit = { box: Box; round: number }

/**
 * The tour of every tool. It opens the real menus for you, lights up one part at a time, and
 * puts its card next to that part, never on it. Everything in the light still works.
 */
export function Tour({ about, from, stage, changes, onEnd }: Props) {
  const steps = useMemo(() => stepsFor(about), [about.hand, about.narrow, about.hovers]) // eslint-disable-line
  const [place, setPlace] = useState({ id: steps[0].id, index: 0 })
  // Turning a phone can change the steps, as some tools are only there on a wider screen. Then it stays about where it was.
  const found = steps.findIndex((step) => step.id === place.id)
  const at = found >= 0 ? found : Math.min(place.index, steps.length - 1)
  const id = steps[at].id
  const step = steps[at]
  const resume = from && from !== steps[0].id ? steps.findIndex((s) => s.id === from) : -1
  const [round, setRound] = useState(0) // goes up when the step has to be put on the screen again
  const now = `${id} ${round}`
  const [readyFor, setReadyFor] = useState('') // the step and round that are on the screen now
  const [triedFor, setTriedFor] = useState('') // the step that you tried
  const ready = readyFor === now || readyFor === `${now} bare`
  // Nothing on your page to show it on yet, such as motion before you drew anything: the card tells it in the middle.
  const bare = readyFor === `${now} bare`
  const tried = triedFor === id
  const changesNow = useRef(changes)
  const before = useRef<Step | undefined>(undefined)
  const baseline = useRef<unknown>(null)

  const card = useRef<HTMLElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const shade = useRef<SVGPathElement>(null)
  const block = useRef<HTMLDivElement>(null)

  const finish = () => {
    keepStop(null)
    onEnd(null)
  }
  const leave = () => {
    if (at > 0) keepStop(step.id)
    onEnd(step.id)
  }
  const way = useRef(1) // forward or back, for a step that can't be shown and is skipped
  const go = (to: number) => {
    const next = steps[to]
    if (!next) return to < 0 ? undefined : finish()
    way.current = to >= at ? 1 : -1
    setPlace({ id: next.id, index: to })
  }
  const goRef = useRef(go)
  useEffect(() => {
    goRef.current = go
  })
  // A step about something that is not on your page, such as the templates on a website that has slides already.
  const skip = () => {
    if (at === 0 || at === steps.length - 1) return
    goRef.current(at + way.current)
  }
  const skipRef = useRef(skip)
  useEffect(() => {
    skipRef.current = skip
  })

  // Each step puts its scene on the screen and opens what is hidden, one button after the other.
  useEffect(() => {
    if (step.id !== steps[0].id) keepStop(step.id)
    const previous = before.current
    const stays = round === 0 && goesOn(previous, step)
    before.current = step
    let over = false
    const stop = () => over
    void (async () => {
      if (!stays) {
        await closeAll(stop)
        if (!stage.set(step.scene)) {
          if (!stop()) setReadyFor(`${step.id} ${round} bare`)
          return
        }
        await pause(step.scene.reshape ? 1300 : 420)
      }
      // Staying in the same menu, only what the last step did not open yet is pressed.
      const opened = (step.open ?? []).slice(stays ? (previous?.open?.length ?? 0) : 0)
      for (const name of opened) if (stop() || !(await press(name, stop, stage))) break
      for (const name of step.press ?? []) if (stop() || !(await press(name, stop, stage))) break
      if (stop()) return
      // It comes to you: the page scrolls to what the step is about.
      const first = step.target.map((name) => find(name)).find(Boolean)
      first?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest', inline: 'nearest' })
      if (step.target.length > 0 && !first) await pause(500)
      if (stop()) return
      if (step.target.length > 0 && !step.target.some((name) => find(name))) return skipRef.current()
      baseline.current = changesNow.current
      setReadyFor(`${step.id} ${round}`)
    })()
    return () => {
      over = true
    }
  }, [step, round]) // eslint-disable-line

  useEffect(() => {
    changesNow.current = changes
    if (ready && step.tries && !step.tries.seen && changes !== baseline.current) setTriedFor(step.id)
  }, [changes, ready, step])

  // A keyboard and VoiceOver go on from the card.
  useEffect(() => card.current?.focus({ preventScroll: true }), [id])

  // Escape leaves the tour, before anything under it can take the key.
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      // The tour itself closes menus with an Escape of its own, which is not yours.
      if (event.key !== 'Escape' || !event.isTrusted) return
      event.preventDefault()
      event.stopImmediatePropagation()
      leave()
    }
    addEventListener('keydown', press, { capture: true })
    return () => removeEventListener('keydown', press, { capture: true })
  })

  // What it lights up can move: a menu opens, a slide glides in, the iPad turns. So it looks every frame.
  const last = useRef<{ side?: Side; missing: number; tries: number; card?: { left: number; top: number } }>({ missing: 0, tries: 0 })
  useEffect(() => {
    last.current = { missing: 0, tries: 0 }
  }, [id])
  useLayoutEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    const follow = () => {
      frame = requestAnimationFrame(follow)
      if (!card.current || !ring.current || !shade.current || !block.current) return
      const screen = { width: innerWidth, height: innerHeight }
      const target = step.target.length > 0 && !bare ? light(step.target) : null
      const memory = last.current
      if (step.target.length > 0 && !bare && !target && ready) {
        // It went away, because you closed its menu or the screen turned: open it again, a few times at most.
        memory.missing += 1
        if (memory.missing > 90 && memory.tries < TRIES) {
          memory.missing = 0
          memory.tries += 1
          before.current = undefined
          setRound((n) => n + 1)
        }
      } else memory.missing = 0
      const also = (step.also ?? []).flatMap((name) => light([name]) ?? [])
      const around = target ? aroundOf(step.target) : []
      const holes = target ? [target, ...also, ...around] : []
      shade.current.setAttribute('d', shadeWith(holes, screen))

      // The light
      const { style } = ring.current
      style.opacity = target ? '1' : '0'
      if (target) {
        const { left, top, width, height } = target.box
        style.transform = `translate(${left}px, ${top}px)`
        style.width = `${width}px`
        style.height = `${height}px`
        style.borderRadius = `${target.round}px`
      }
      // Only to look at: pressing it would take you out of the tour.
      const blocks = target && (step.look || !ready) ? target.box : null
      Object.assign(block.current.style, blocks ? { display: 'block', transform: `translate(${blocks.left}px, ${blocks.top}px)`, width: `${blocks.width}px`, height: `${blocks.height}px` } : { display: 'none' })

      // The card, next to it
      const size = { width: card.current.offsetWidth, height: card.current.offsetHeight }
      const avoid = [...also, ...around].map((lit) => lit.box)
      const spot = placeCard({ target: target?.box ?? null, card: size, screen, avoid, before: memory.side })
      memory.side = spot.side
      const from = memory.card
      const share = from && !calm ? 0.25 : 1
      const to = from ? { left: from.left + (spot.left - from.left) * share, top: from.top + (spot.top - from.top) * share } : spot
      if (from && Math.hypot(to.left - spot.left, to.top - spot.top) < 0.5) Object.assign(to, { left: spot.left, top: spot.top })
      memory.card = to
      card.current.style.transform = `translate(${Math.round(to.left)}px, ${Math.round(to.top)}px)`
      card.current.dataset.covers = String(target && hidden({ ...to, ...size }, [target.box]) > 0)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [step, ready, bare])

  // A try that waits for something to show up, such as the code of what you drew.
  useEffect(() => {
    const seen = step.tries?.seen
    if (!ready || !seen) return
    const timer = setInterval(() => find(seen) && setTriedFor(step.id), 250)
    return () => clearInterval(timer)
  }, [step, ready])

  const sectionAt = SECTIONS.indexOf(step.section)
  const nextSection = steps.findIndex((s) => SECTIONS.indexOf(s.section) > sectionAt)
  const isLast = at === steps.length - 1
  const welcome = at === 0

  return (
    <div className="tour" data-ready={ready || undefined}>
      <svg className="tour-shade" aria-hidden="true">
        <path ref={shade} fillRule="evenodd" />
      </svg>
      <div ref={block} className="tour-block" />
      <div ref={ring} className="tour-ring" />
      <section ref={card} className="tour-card" tabIndex={-1} role="dialog" aria-modal="false" aria-labelledby="tour-title">
        <header>
          <span className="tour-section">{step.section}</span>
          <span className="tour-count">
            Step {at + 1} of {steps.length}
          </span>
          <button type="button" className="tour-close" aria-label="Leave the tour. It goes on here next time." onClick={leave}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <progress max={steps.length} value={at + 1} aria-hidden="true" />
        <div key={id} className="tour-words" aria-live="polite">
          <h2 id="tour-title">{step.title}</h2>
          <p>{step.text}</p>
          {welcome && (
            <p className="tour-small">
              {steps.length} steps in {new Set(steps.map((s) => s.section)).size - 1} parts. Skip jumps to the next part, and × stops the tour until next time.
            </p>
          )}
          {step.tries && (
            <p className={`tour-try${tried ? ' done' : ''}`}>
              {tried ? (
                <>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  {step.tries.well}
                </>
              ) : (
                step.tries.ask
              )}
            </p>
          )}
        </div>
        <footer>
          {welcome && resume > 0 ? (
            <>
              <button type="button" className="tour-back" onClick={() => go(1)}>
                Start again
              </button>
              <button type="button" className="tour-next" onClick={() => go(resume)}>
                Go on at step {resume + 1}
              </button>
            </>
          ) : (
            <>
              {at > 0 && (
                <button type="button" className="tour-back" onClick={() => go(at - 1)}>
                  Back
                </button>
              )}
              {!welcome && !isLast && nextSection > 0 && (
                <button type="button" className="tour-skip" onClick={() => go(nextSection)}>
                  Skip
                </button>
              )}
              <button type="button" className="tour-next" onClick={() => (isLast ? finish() : go(at + 1))}>
                {welcome ? 'Start the tour' : isLast ? 'Start creating' : 'Next'}
              </button>
            </>
          )}
        </footer>
      </section>
    </div>
  )
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** Closes what a step opened, also the menus that only know Escape, so the next one begins the same. */
async function closeAll(stop: () => boolean) {
  for (let i = 0; i < 6 && !stop() && document.querySelector('.popover, .reshape, .link-layer'); i++) {
    // From the page, as a real key would come, since what listens may look at where it came from.
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await pause(70)
  }
}

/**
 * Presses a real button, once it is on the screen. `bring:` only scrolls it into sight, `at:` taps the slide
 * where it is, and `point:` touches it the way a finger does, for what listens to the pointer and not to clicks.
 */
async function press(name: string, stop: () => boolean, stage: Stage): Promise<boolean> {
  const [, way = '', rest] = /^(?:(bring|at|point):)?(.*)$/.exec(name) ?? []
  const wanted = rest ?? name
  const started = performance.now()
  // A file input is hidden behind its button, so it only has to be there.
  const hiddenToo = way === 'bring' && wanted.includes('input[type="file"]')
  let element = find(wanted, hiddenToo)
  while (!element && performance.now() - started < WAIT) {
    if (stop()) return false
    await pause(60)
    element = find(wanted, hiddenToo)
  }
  if (!element) return false
  if (!hiddenToo) element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const part = way === 'point' ? (element.querySelector('path, circle, rect') ?? element) : element
  const rect = part.getBoundingClientRect()
  const [x, y] = [rect.left + rect.width / 2, rect.top + rect.height / 2]
  if (way === 'at') stage.tap(x, y)
  else if (way === 'point') {
    try {
      for (const type of ['pointerdown', 'pointerup']) {
        const touch = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0 }
        part.dispatchEvent(new PointerEvent(type, { ...touch, buttons: type === 'pointerdown' ? 1 : 0 }))
      }
    } catch {
      // Some parts hold on to a real finger only. The step still shows where to touch.
    }
  } else if (way === 'bring' && element instanceof HTMLInputElement && element.type === 'file' && stage.photo) {
    // Picks the practice picture for you, as if you had chosen it yourself.
    try {
      const files = new DataTransfer()
      files.items.add(stage.photo)
      element.files = files.files
      element.dispatchEvent(new Event('change', { bubbles: true }))
    } catch {
      return false
    }
    await pause(1500) // it is turned into shapes first
  } else if (way !== 'bring') element.click()
  await pause(SETTLE)
  return true
}

/** The first visible element for a name: a selector, maybe with "|Words" that it has to say. */
function find(name: string, hiddenToo = false): HTMLElement | null {
  const split = name.lastIndexOf('|')
  const [selector, words] = split > 0 ? [name.slice(0, split), name.slice(split + 1)] : [name, '']
  let all: HTMLElement[]
  try {
    all = [...document.querySelectorAll<HTMLElement>(selector)]
  } catch {
    return null
  }
  return (
    all.find((element) => {
      if (element.closest('.tour')) return false
      if (words && !(element.textContent ?? '').includes(words) && !(element.getAttribute('aria-label') ?? '').includes(words)) return false
      if (hiddenToo) return true
      if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false
      const rect = element.getBoundingClientRect()
      return rect.width >= 1 && rect.height >= 1
    }) ?? null
  )
}

/** The first of these names on the screen, with a little light around it. */
function light(names: string[]): Lit | null {
  for (const name of names) {
    const element = find(name)
    if (!element) continue
    const rect = element.getBoundingClientRect()
    const left = Math.max(EDGE, rect.left - AROUND)
    const top = Math.max(EDGE, rect.top - AROUND)
    const width = Math.min(innerWidth - EDGE, rect.right + AROUND) - left
    const height = Math.min(innerHeight - EDGE, rect.bottom + AROUND) - top
    if (width < 8 || height < 8) continue
    const own = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 10
    return { box: { left, top, width, height }, round: Math.min(own + AROUND, width / 2, height / 2) }
  }
  return null
}

/** The menu or window that what is lit lies in. It stays bright, and the card stays off it. */
function aroundOf(names: string[]): Lit[] {
  for (const name of names) {
    const element = find(name)
    if (!element) continue
    const holder = element.closest<HTMLElement>('.popover, .thing-menu, .reshape-tools, .logo-bar, .link-layer')
    if (!holder || holder === element) return []
    const rect = holder.getBoundingClientRect()
    return [{ box: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, round: 20 }]
  }
  return []
}

/** All of the screen dark but for the holes. */
function shadeWith(holes: Lit[], { width, height }: { width: number; height: number }): string {
  const outside = `M0 0H${width}V${height}H0Z`
  const rounded = ({ box: { left: x, top: y, width: w, height: h }, round }: Lit) => {
    const r = Math.max(0, Math.min(round, w / 2, h / 2))
    return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
  }
  // Holes that overlap would light each other up again with even-odd, so only those that lie apart are cut.
  const apart: Lit[] = []
  for (const hole of holes) {
    const join = apart.findIndex((other) => hidden(other.box, [hole.box]) > 0)
    if (join === -1) apart.push(hole)
    else {
      const a = apart[join].box
      const b = hole.box
      const left = Math.min(a.left, b.left)
      const top = Math.min(a.top, b.top)
      apart[join] = {
        box: { left, top, width: Math.max(a.left + a.width, b.left + b.width) - left, height: Math.max(a.top + a.height, b.top + b.height) - top },
        round: Math.min(apart[join].round, hole.round),
      }
    }
  }
  return [outside, ...apart.map(rounded)].join('')
}
