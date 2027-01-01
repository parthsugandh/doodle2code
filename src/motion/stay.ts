type Timeline = new (options: { source: Element; axis: 'block' }) => AnimationTimeline

/**
 * Slides with data-stays keep their place while the next one slides over them. On a downloaded website
 * `position: sticky` does this. Here the page is scaled, and then sticky goes by the wrong sizes.
 * The browser moves them along with your scrolling itself, so they never shake. Gives the function that stops it.
 */
export function letStay(sheet: HTMLElement): () => void {
  const slides = [...sheet.querySelectorAll<HTMLElement>('.slide[data-stays]')]
  const scroller = sheet.closest('.page-scroll')
  const { ScrollTimeline } = window as { ScrollTimeline?: Timeline }
  if (!slides.length || !scroller || !ScrollTimeline || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}

  let moves: Animation[] = []
  const stop = () => moves.forEach((move) => move.cancel())
  const start = () => {
    stop()
    // Not how big it looks right now, because it still grows a little when it opens.
    const scale = sheet.parentElement!.offsetWidth / sheet.offsetWidth
    const end = scroller.scrollHeight - scroller.clientHeight
    moves = slides.flatMap((slide) => {
      const tall = slide.offsetHeight * scale
      const from = slide.offsetTop * scale + Math.max(0, tall - scroller.clientHeight) // you see all of it first
      if (from >= end) return []
      const until = Math.min(end, from + tall)
      const far = `0 ${(until - from) / scale}px`
      const frames = [
        { translate: '0 0', offset: 0 },
        { translate: '0 0', offset: from / end },
        { translate: far, offset: until / end },
        { translate: far, offset: 1 },
      ]
      return [slide.animate(frames, { timeline: new ScrollTimeline({ source: scroller, axis: 'block' }), fill: 'both', duration: 'auto' } as KeyframeAnimationOptions)]
    })
  }
  const observer = new ResizeObserver(start)
  observer.observe(sheet)
  sheet.dataset.staying = ''
  observer.observe(scroller)
  return () => {
    observer.disconnect()
    delete sheet.dataset.staying
    stop()
  }
}
