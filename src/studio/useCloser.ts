import { useEffect, useRef, useState } from 'react'
import { createInputRules } from '../ink/inputRules'
import type { Point } from '../shape/geometry'
import { moved, WHOLE, type View } from './closer'
import { ZOOMED, type Goal } from './useGlide'

const SLOP = 6 // px; two parts of a resting hand do not move this much
const GLIDE = 90 // ms; how fast it gets there after a tap
const REST = 160 // ms without a wheel turning before it gets sharp again
const ECHO = 400 // ms in which the browser may still send a click that belongs to your fingers
const TWICE = 350 // ms between two taps
const LOOK = 3 // how close two taps bring you

type Parts = {
  area: () => HTMLElement | null // where your fingers are
  target: () => HTMLElement | null | undefined // what gets bigger
  on?: boolean
  draws?: boolean // one finger and the mouse draw, so only two fingers and a wheel move it
  twice?: boolean // two taps look closer, and two more go back
}

/** What a finger pulls itself, instead of moving everything. */
const HELD = '.thing.chosen, button:not(.thing-body), input, textarea, [contenteditable]'

/**
 * Two fingers make it bigger, and move it around. So do a trackpad, and a wheel with Ctrl or Cmd. Once
 * it is bigger one finger or the mouse moves it too. The Pencil keeps doing what it did.
 * It changes the element itself, because it happens many times a second.
 */
export function useCloser({ area, target, on = true, draws = false, twice = false }: Parts) {
  const parts = useRef({ area, target, draws, twice })
  useEffect(() => {
    parts.current = { area, target, draws, twice }
  })
  const [closer] = useState(() => {
    let view: View = WHOLE
    let goal = 1
    let frame = 0
    const listeners = new Set<() => void>()

    const say = (next: number) => {
      if (next === goal) return
      goal = next
      for (const heard of listeners) heard()
    }
    const show = (next: View, moving: boolean) => {
      const element = parts.current.target()
      if (!element) return
      view = next
      const whole = view.zoom === 1
      element.style.transformOrigin = whole ? '' : '0 0'
      element.style.transform = whole ? '' : `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`
      // A photo of it is moved meanwhile. It is only drawn again, and sharp, once you let go.
      element.style.willChange = moving ? 'transform' : ''
      parts.current.area()?.toggleAttribute('data-closer', !whole)
      element.dispatchEvent(new Event(ZOOMED))
    }
    /** Where a spot on the screen is, counted from the corner it has at zoom 1. */
    const place = () => {
      const { left, top, width, height } = parts.current.target()!.getBoundingClientRect()
      const at = [left - view.x, top - view.y]
      return { size: { width: width / view.zoom, height: height / view.zoom }, spot: ([x, y]: Point): Point => [x - at[0], y - at[1]] }
    }
    const move = (from: Point, to: Point, by: number) => {
      if (!parts.current.target()) return
      cancelAnimationFrame(frame)
      const { size, spot } = place()
      show(moved(view, spot(from), spot(to), by, size), true)
      say(view.zoom)
    }
    /** Sharp again. Almost whole is whole. */
    const settle = () => {
      if (view.zoom < 1.04) zoomTo(1)
      else show(view, false)
    }
    /** Around a spot on the screen, or else the middle of what you see. */
    const zoomTo = (next: number, around?: Point) => {
      const element = parts.current.target()
      const room = parts.current.area()?.getBoundingClientRect()
      if (!element || !room) return
      cancelAnimationFrame(frame)
      const { size, spot } = place()
      const held = spot(around ?? [room.left + room.width / 2, room.top + room.height / 2])
      say(next)
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
      let last = performance.now()
      const step = (time: number) => {
        const share = calm ? 1 : 1 - Math.exp(-Math.max(8, time - last) / GLIDE)
        last = time
        const left = Math.log(next / view.zoom)
        const there = Math.abs(left) < 0.004 || calm
        show(moved(view, held, held, there ? next / view.zoom : Math.exp(left * share), size), !there)
        if (there && next === 1) show(WHOLE, false)
        if (!there) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    const reset = () => {
      cancelAnimationFrame(frame)
      if (parts.current.target()) show(WHOLE, false)
      parts.current.area()?.removeAttribute('data-closer')
      view = WHOLE
      say(1)
    }
    const heard: Goal = {
      now: () => goal,
      listen: (listener) => {
        listeners.add(listener)
        return () => void listeners.delete(listener)
      },
    }
    return { goal: heard, isWhole: () => view.zoom === 1, move, settle, zoomTo, reset }
  })

  useEffect(() => {
    const element = parts.current.area()
    if (!on || !element) return
    const stop = new AbortController()
    const { signal } = stop
    const listen = <Name extends keyof HTMLElementEventMap>(name: Name, heard: (event: HTMLElementEventMap[Name]) => void) =>
      element.addEventListener(name, heard, { signal, passive: false, capture: true })

    const rules = createInputRules()
    let held: { points: Point[]; start: Point[]; acts: boolean } | null = null
    let ended = -Infinity // when you last let go after moving it
    let resting = 0

    const pointsOf = (event: TouchEvent) => [...event.touches].filter((t) => element.contains(t.target as Node)).map((t): Point => [t.clientX, t.clientY])
    const letGo = () => {
      if (!held) return
      if (held.acts) {
        ended = performance.now()
        closer.settle()
      }
      held = null
    }
    /** Your fingers may start on something that has a use for one finger. */
    const take = (event: TouchEvent) => {
      const points = pointsOf(event)
      const acts = held?.acts ?? false
      const alone = points.length === 1 && !acts && (closer.isWhole() || parts.current.draws || (event.target as Element).closest(HELD) !== null)
      if (points.length === 0 || points.length > 2 || alone || rules.blocksScroll(event.touches, performance.now())) return letGo()
      held = { points, start: points, acts }
    }
    listen('touchstart', take)
    listen('touchmove', (event) => {
      if (!held) return
      const points = pointsOf(event)
      if (points.length !== held.points.length || rules.blocksScroll(event.touches, performance.now())) return letGo()
      if (points.length === 2 && event.cancelable) event.preventDefault() // it would scroll
      const { start } = held
      held.acts ||= points.some(([x, y], i) => Math.hypot(x - start[i][0], y - start[i][1]) > SLOP)
      if (!held.acts) return
      if (event.cancelable) event.preventDefault()
      closer.move(middle(held.points), middle(points), wide(points) / wide(held.points))
      held.points = points
    })
    listen('touchend', take)
    listen('touchcancel', take)

    // While two fingers look closer, neither of them drags what it is on.
    let mouse: { at: Point; start: Point; acts: boolean } | null = null
    listen('pointerdown', (event) => {
      if (event.pointerType === 'pen') {
        letGo()
        rules.startStroke(event.pointerId, 'pen')
      }
      const free = event.pointerType === 'mouse' && event.button === 0 && !parts.current.draws && !closer.isWhole() && !(event.target as Element).closest(HELD)
      if (free) mouse = { at: [event.clientX, event.clientY], start: [event.clientX, event.clientY], acts: false }
    })
    listen('pointermove', (event) => {
      if (event.pointerType === 'touch' && held && (held.acts || held.points.length === 2)) event.stopPropagation()
      if (!mouse || event.pointerType !== 'mouse') return
      if (event.buttons === 0) return void (mouse = null)
      const to: Point = [event.clientX, event.clientY]
      mouse.acts ||= Math.hypot(to[0] - mouse.start[0], to[1] - mouse.start[1]) > SLOP
      if (!mouse.acts) return
      closer.move(mouse.at, to, 1)
      mouse.at = to
    })
    const lift = (event: PointerEvent) => {
      if (event.pointerType === 'pen') rules.endStroke(event.pointerId, performance.now())
      if (event.pointerType !== 'mouse' || !mouse) return
      if (mouse.acts) {
        ended = performance.now()
        closer.settle()
      }
      mouse = null
    }
    listen('pointerup', lift)
    listen('pointercancel', lift)
    listen('dragstart', (event) => event.preventDefault()) // a mouse would take the picture along

    let tapped: { at: Point; time: number } | null = null
    listen('click', (event) => {
      if (!event.isTrusted) return
      if (performance.now() - ended < ECHO) return event.stopPropagation()
      if (!parts.current.twice || (event.target as Element).closest('button')) return
      const at: Point = [event.clientX, event.clientY]
      const again = tapped && performance.now() - tapped.time < TWICE && Math.hypot(at[0] - tapped.at[0], at[1] - tapped.at[1]) < 24
      tapped = again ? null : { at, time: performance.now() }
      if (again) closer.zoomTo(closer.isWhole() ? LOOK : 1, at)
    })

    const rest = () => {
      clearTimeout(resting)
      resting = window.setTimeout(closer.settle, REST)
    }
    listen('wheel', (event) => {
      const at: Point = [event.clientX, event.clientY]
      const closes = event.ctrlKey || event.metaKey
      if (!closes && closer.isWhole()) return
      event.preventDefault()
      if (closes) closer.move(at, at, Math.exp(-event.deltaY * 0.01))
      else closer.move(at, [at[0] - event.deltaX, at[1] - event.deltaY], 1)
      rest()
    })
    // Safari on a Mac has events of its own for two fingers on a trackpad.
    let scale = 1
    const pinch = (event: Event) => {
      event.preventDefault()
      const { scale: now, clientX, clientY } = event as Event & { scale: number; clientX: number; clientY: number }
      if (event.type === 'gesturechange' && !held) {
        closer.move([clientX, clientY], [clientX, clientY], now / scale)
        rest()
      }
      scale = event.type === 'gesturechange' ? now : 1
    }
    for (const name of ['gesturestart', 'gesturechange']) element.addEventListener(name, pinch, { signal, passive: false })
    addEventListener('resize', closer.reset, { signal })
    return () => {
      stop.abort()
      clearTimeout(resting)
      closer.reset()
    }
  }, [on, closer])

  return closer
}

const middle = (points: Point[]): Point => [
  points.reduce((sum, [x]) => sum + x, 0) / points.length,
  points.reduce((sum, [, y]) => sum + y, 0) / points.length,
]
const wide = ([a, b]: Point[]) => (b ? Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])) : 1)
