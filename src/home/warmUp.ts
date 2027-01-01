/**
 * Someone who is logged in will most likely draw next. Once the home page is calm, the drawing app is
 * fetched ahead, so Start drawing opens it right after its blue circle instead of waiting for it then.
 */
let warm = false

export function warmUpDrawing(now = false) {
  const later = (work: () => void) =>
    now ? work() : 'requestIdleCallback' in window ? requestIdleCallback(work, { timeout: 4000 }) : setTimeout(work, 2500)
  later(async () => {
    if (warm) return
    warm = true
    try {
      const page = await fetch('/draw/', { credentials: 'same-origin' }).then((answer) => (answer.ok ? answer.text() : ''))
      const files = new Set([...page.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map(([, file]) => file))
      for (const file of files) {
        const link = document.createElement('link')
        link.rel = file.endsWith('.css') ? 'prefetch' : 'modulepreload'
        link.href = file
        document.head.append(link)
      }
    } catch {
      // Offline or in a hurry: the drawing app simply loads when you open it.
    }
  })
}

/** Anyone else gets it the moment a finger or the mouse comes to a button that goes there. */
export function warmUpOnTheWay() {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href^="/draw/"]')) {
    for (const type of ['pointerenter', 'pointerdown', 'focus']) link.addEventListener(type, () => warmUpDrawing(true), { once: true, passive: true })
  }
}
