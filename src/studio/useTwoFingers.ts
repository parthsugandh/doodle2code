import { useEffect, type RefObject } from 'react'
import { TOGETHER_MS } from '../ink/inputRules'

const SLOWS = 320 // ms in which it loses most of its speed after you let go

/** While one finger draws, two or more fingers scroll. The browser only does that for one, so this does it instead. */
export function useTwoFingers(area: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const view = area.current
    if (!on || !view) return
    let first = 0 // when the first finger came
    let held: { y: number; time: number } | null = null
    let speed = 0 // px per ms
    let frame = 0
    const middle = ({ touches }: TouchEvent) => Array.from(touches).reduce((sum, t) => sum + t.clientY, 0) / touches.length

    const start = (event: TouchEvent) => {
      cancelAnimationFrame(frame)
      if (event.touches.length === 1) first = performance.now()
      const together = event.touches.length > 1 && (held !== null || performance.now() - first < TOGETHER_MS)
      held = together ? { y: middle(event), time: performance.now() } : null
      speed = 0
    }
    const move = (event: TouchEvent) => {
      if (!held || event.touches.length < 2) return
      if (event.cancelable) event.preventDefault()
      const [y, time] = [middle(event), performance.now()]
      view.scrollTop -= y - held.y
      speed += ((held.y - y) / Math.max(1, time - held.time) - speed) * 0.4
      held = { y, time }
    }
    const end = (event: TouchEvent) => {
      if (!held) return
      if (event.touches.length > 1) {
        held = { y: middle(event), time: performance.now() } // one of three went, the others go on
        return
      }
      if (performance.now() - held.time > 60) speed = 0 // you held still first
      held = null
      let last = performance.now()
      let top = view.scrollTop // scrollTop itself may round
      const glide = (now: number) => {
        top += speed * (now - last)
        speed *= Math.exp(-(now - last) / SLOWS)
        last = now
        view.scrollTop = top
        if (Math.abs(speed) > 0.02) frame = requestAnimationFrame(glide)
      }
      frame = requestAnimationFrame(glide)
    }
    view.addEventListener('touchstart', start, { passive: true })
    view.addEventListener('touchmove', move, { passive: false })
    view.addEventListener('touchend', end)
    view.addEventListener('touchcancel', end)
    return () => {
      cancelAnimationFrame(frame)
      view.removeEventListener('touchstart', start)
      view.removeEventListener('touchmove', move)
      view.removeEventListener('touchend', end)
      view.removeEventListener('touchcancel', end)
    }
  }, [area, on])
}
