import { useRef } from 'react'

const SEEN = 170 // ms; the quickest tap still shows

/** Marks what you press, for studio.css. Safari's own :active is often over before you see it. */
export function usePress(ripples: boolean) {
  const ripple = useRef<SVGCircleElement>(null)
  const since = useRef(0)
  const timer = useRef(0)

  function press(element: HTMLElement, at?: { clientX: number; clientY: number }) {
    clearTimeout(timer.current)
    since.current = performance.now()
    element.dataset.press = ''
    if (ripples) spread(ripple.current, at)
  }
  function release(element: HTMLElement) {
    if (element.dataset.press === undefined) return
    clearTimeout(timer.current)
    const left = SEEN - (performance.now() - since.current)
    timer.current = window.setTimeout(() => delete element.dataset.press, Math.max(0, left))
  }
  return { ripple, press, release }
}

/** A ring that spreads from your finger, or from the middle. */
function spread(circle: SVGCircleElement | null, at?: { clientX: number; clientY: number }) {
  if (!circle || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const svg = circle.ownerSVGElement!
  const { x, y, width, height } = svg.viewBox.baseVal
  const box = svg.getBoundingClientRect()
  const across = at ? (at.clientX - box.left) / box.width : 0.5
  const down = at ? (at.clientY - box.top) / box.height : 0.5
  const spot = `translate(${x + across * width}px, ${y + down * height}px)`
  const far = Math.hypot(width * Math.max(across, 1 - across), height * Math.max(down, 1 - down))
  circle.animate(
    [
      { transform: `${spot} scale(0)`, opacity: 0.38 },
      { transform: `${spot} scale(${far})`, opacity: 0 },
    ],
    { duration: 620, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
  )
}
