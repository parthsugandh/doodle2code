const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const SMOOTH = 'cubic-bezier(0.22, 1, 0.36, 1)'

/**
 * How it works moves as you use it: the steps come in one after the other as you scroll to them, and a step
 * opens and closes by growing and shrinking, with its words rising in, instead of jumping.
 */
export function setUpGuideMotion() {
  const guide = document.querySelector<HTMLElement>('#guide')
  const list = guide?.querySelector('ol')
  if (!guide || !list) return

  // The steps come in when you get to them, once.
  list.classList.add('waiting')
  new IntersectionObserver(
    ([entry], watcher) => {
      if (!entry.isIntersecting) return
      list.classList.add('in')
      watcher.disconnect()
    },
    { rootMargin: '0px 0px -15% 0px' },
  ).observe(list)

  const all = [...list.querySelectorAll('details')]
  // The browser would close the other step at once, so here it closes with its own motion.
  if (!calm()) for (const details of all) details.removeAttribute('name')
  for (const details of all) {
    const summary = details.querySelector('summary')
    const inside = details.querySelector<HTMLElement>('summary + div')
    if (!summary || !inside) continue
    summary.addEventListener('click', (event) => {
      if (calm()) return
      event.preventDefault()
      if (details.open) return shut(details, inside)
      for (const other of all) {
        const otherInside = other.querySelector<HTMLElement>('summary + div')
        if (other !== details && other.open && otherInside) shut(other, otherInside)
      }
      details.open = true
      const height = inside.offsetHeight
      inside.animate([{ height: '0px', opacity: 0 }, { height: `${height}px`, opacity: 1 }], { duration: 420, easing: SMOOTH })
    })
  }
}

function shut(details: HTMLDetailsElement, inside: HTMLElement) {
  const height = inside.offsetHeight
  details.classList.add('closing')
  const moving = inside.animate([{ height: `${height}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 320, easing: SMOOTH })
  moving.onfinish = moving.oncancel = () => {
    details.open = false
    details.classList.remove('closing')
  }
}
