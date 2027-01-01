import { watchArrivals } from '../motion/arrive.js'
import '../motion/arrive.css'
import { find } from './scene'

/** Headings come up word by word, and tiles land, when they first come into view. */
export function showRisingWords() {
  const headings = document.querySelectorAll<HTMLElement>('section > h2, .heading h2, #plan h2, .play-words h2')
  for (const heading of headings) if (!heading.closest('#scribble')) heading.dataset.arrives = 'rise'
  watchArrivals(document)
  // The first heading waits for the opening, and the scribble shows its own.
  find('h1 > span:first-child').dataset.arrives = 'rise'

  const arrivals = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        target.classList.add('in')
        arrivals.unobserve(target)
      }
    },
    { threshold: 0.15 },
  )
  for (const part of document.querySelectorAll('#tool-list, .slab')) arrivals.observe(part)
}
