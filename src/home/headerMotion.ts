import { leaveThroughCurtain } from '../mosaic/curtain'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

let gliding = 0

/** Scrolls to a place on the page at an even pace, never too slow. A finger or the wheel takes over at once. */
function glideTo(top: number) {
  cancelAnimationFrame(gliding)
  const from = scrollY
  const far = Math.abs(top - from)
  if (calm() || far < 2) return scrollTo({ top, behavior: 'instant' })
  const duration = Math.min(1100, Math.max(520, far / 3))
  const start = performance.now()
  const stop = () => cancelAnimationFrame(gliding)
  for (const type of ['wheel', 'touchstart', 'keydown']) addEventListener(type, stop, { once: true, passive: true })
  const step = (now: number) => {
    const done = Math.min(1, (now - start) / duration)
    scrollTo({ top: from + (top - from) * ease(done), behavior: 'instant' })
    if (done < 1) gliding = requestAnimationFrame(step)
  }
  gliding = requestAnimationFrame(step)
}

/**
 * Every button in the bar at the top moves you somewhere with a transition: a part of this page glides into sight,
 * and another page comes through the mosaic tiles, which grow from where you tapped.
 */
export function setUpHeaderMotion() {
  const links = document.querySelectorAll<HTMLAnchorElement>('.top a, #phone-links a, .pitch a')
  for (const link of links) {
    const href = link.getAttribute('href') ?? ''
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button > 0) return
      if (href.startsWith('#')) {
        const part = document.querySelector(href)
        if (!part) return
        event.preventDefault()
        const bar = document.querySelector('.top')?.getBoundingClientRect().bottom ?? 0
        glideTo(part.getBoundingClientRect().top + scrollY - Math.max(0, bar) - 12)
        history.replaceState(null, '', href)
      } else if (href === '/' && location.pathname === '/') {
        event.preventDefault()
        glideTo(0)
      } else if (href.startsWith('/login/') || href.startsWith('/signup/')) {
        event.preventDefault()
        const box = link.getBoundingClientRect()
        void leaveThroughCurtain(event.clientX || box.left + box.width / 2, event.clientY || box.top + box.height / 2, href)
      }
    })
  }
}
