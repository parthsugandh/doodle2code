/** Headings slide up word by word, and tiles land, when they first come into view. */
export function showRisingWords() {
  const headings = document.querySelectorAll(
    'h1 > span:first-child, section > h2, .heading h2, #plan h2, #scribble h2, .play-words h2',
  )
  for (const heading of headings) {
    heading.innerHTML = (heading.textContent ?? '')
      .trim()
      .split(/\s+/)
      .map((word, i) => `<span class="rise"><i style="--i:${i}">${word}</i></span>`)
      .join(' ')
  }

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
  // The first heading waits for the opening, and the scribble shows its own.
  for (const heading of headings) if (!heading.closest('h1, #scribble')) arrivals.observe(heading)
  for (const part of document.querySelectorAll('#tool-list, .slab')) arrivals.observe(part)
}
