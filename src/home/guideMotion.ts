const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const SMOOTH = 'cubic-bezier(0.22, 1, 0.36, 1)'
const FADE = 150 // ms for the open step's words to fade before the next one opens

/**
 * How it works moves as you use it: the steps come in one after the other as you scroll to them, and a step
 * opens and closes by sliding the steps under it into their new places, with its words rising in, instead of
 * jumping. Only things the graphics card moves on its own are animated (position by transform, and opacity),
 * never heights, so nothing has to be measured again while it moves, and it stays smooth.
 */
export function setUpGuideMotion() {
  const guide = document.querySelector<HTMLElement>('#guide')
  const list = guide?.querySelector('ol')
  if (!guide || !list) return
  const all = [...list.querySelectorAll('details')]

  // The steps come in when you get to them, once. The pictures are made ready a little before that, so opening
  // a step never waits for one.
  list.classList.add('waiting')
  new IntersectionObserver(
    ([entry], watcher) => {
      if (!entry.isIntersecting) return
      for (const img of list.querySelectorAll('img')) {
        img.loading = 'eager'
        img.decode().catch(() => {})
      }
      watcher.disconnect()
    },
    { rootMargin: '900px 0px' },
  ).observe(list)
  new IntersectionObserver(
    ([entry], watcher) => {
      if (!entry.isIntersecting) return
      list.classList.add('in')
      watcher.disconnect()
    },
    { rootMargin: '0px 0px -15% 0px' },
  ).observe(list)

  // The browser would close the other step at once, so here it closes with its own motion.
  if (!calm()) for (const details of all) details.removeAttribute('name')
  let busy = false
  for (const details of all) {
    const summary = details.querySelector('summary')
    if (!summary) continue
    summary.addEventListener('click', async (event) => {
      if (calm()) return
      event.preventDefault()
      if (busy) return
      busy = true
      try {
        const open = all.find((other) => other.open)
        if (open) await fadeOut(open)
        // Where each part is now, then where it will be, and it slides from the one to the other.
        const parts = moving(all, [open, details])
        // A part that was hidden has no place to come from; it fades in with its step instead.
        const before = parts.map((part) => (part.offsetParent ? part.getBoundingClientRect().top : null))
        if (open) open.open = false
        if (open !== details) details.open = true
        parts.forEach((part, i) => {
          const from = before[i]
          if (from === null || !part.offsetParent) return
          const moved = from - part.getBoundingClientRect().top
          if (Math.abs(moved) > 0.5)
            part.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: 480, easing: SMOOTH })
        })
        const inside = details.querySelector<HTMLElement>('summary + div')
        if (details.open && inside) inside.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: 60, easing: 'ease-out', fill: 'backwards' })
      } finally {
        busy = false
      }
    })
  }
}

/**
 * The parts that slide. A closed step slides whole, with its lines. In the step that opens or closes, only its
 * title and words move, and its picture where it sits in line: moving the whole step would carry along the
 * picture placed beside the list on a wide screen.
 */
function moving(all: HTMLDetailsElement[], changing: (HTMLDetailsElement | undefined)[]): HTMLElement[] {
  return all.flatMap((details) =>
    changing.includes(details)
      ? [...details.querySelectorAll<HTMLElement>('summary, p, img')].filter(
          (part) => part.tagName !== 'IMG' || getComputedStyle(part).position !== 'absolute',
        )
      : [details],
  )
}

function fadeOut(details: HTMLDetailsElement) {
  const inside = details.querySelector<HTMLElement>('summary + div')
  if (!inside) return Promise.resolve()
  details.classList.add('closing')
  const going = inside.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE, easing: 'ease-in', fill: 'forwards' })
  return going.finished.then(
    () => {
      going.cancel()
      details.classList.remove('closing')
    },
    () => details.classList.remove('closing'),
  )
}
