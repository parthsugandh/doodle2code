// Things that keep moving along a path that someone drew.
// The app and every website you download use this same file.

/** What data-route says: "loop" or "back", how long it takes in ms, and how far it is from its own place. */
function readRoute(text) {
  const [way, time, ...points] = text.split(' ')
  const steps = points.map((point) => point.split(',').map((part) => `calc(${part} * var(--px, 1px))`).join(' '))
  return { loops: way === 'loop', time: Number(time), steps }
}

/** Lets one thing go along its path, for ever or a few times. */
export function travel(element, text, times = Infinity) {
  const { loops, time, steps } = readRoute(text)
  return element.animate(
    steps.map((translate) => ({ translate })),
    // A closed path goes round and round. On an open one it turns around at the ends, slowly.
    { duration: time, iterations: times, direction: loops ? 'normal' : 'alternate', easing: loops ? 'linear' : 'ease-in-out' },
  )
}

/** Everything with data-route starts to move, and rests while you do not see it. Gives the function that stops it. */
export function followRoutes(root = document) {
  const all = [...root.querySelectorAll('[data-route]')]
  if (all.length === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const small = matchMedia('(width < 600px)')
  const moves = new Map()
  const start = () => {
    for (const element of all) {
      moves.get(element)?.cancel()
      moves.set(element, travel(element, (small.matches && element.dataset.routePhone) || element.dataset.route))
    }
  }
  start()
  small.addEventListener('change', start)
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      for (const [element, move] of moves) {
        if (element.parentElement !== target) continue
        if (isIntersecting) move.play()
        else move.pause()
      }
    }
  })
  for (const slide of new Set(all.map((element) => element.parentElement))) observer.observe(slide)
  return () => {
    small.removeEventListener('change', start)
    observer.disconnect()
    for (const move of moves.values()) move.cancel()
  }
}
