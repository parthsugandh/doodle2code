import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { wayDown } from '../page/wayDown'
import { Logo, MadeWith, OwnBrand } from '../studio/Logo'
import { useNarrow } from '../studio/hands'
import { putOnTab, shapeOf } from '../studio/ownLogo'
import { showPart } from '../studio/showPart'
import { webPages, type Site } from '../studio/site'
import '../studio/studio.css'
import { Website } from '../studio/Website'

type Spot = { slide: string; smooth: boolean }

/** A finished website, for someone who only looks at it. The same as See website in the app. */
export function Visit({ site, name }: { site: Site; name: string }) {
  const pages = webPages(site.slides)
  const [spot, setSpot] = useState<Spot>(() => ({ slide: location.hash.slice(1), smooth: false }))
  const page = pages.find((slides) => slides.some((slide) => slide.id === spot.slide)) ?? pages[0]
  const scroller = useRef<HTMLElement>(null)
  const phone = useNarrow()

  const goTo = useCallback((slide: string) => {
    history.pushState(null, '', `#${slide}`) // so that the back button works, as on any website
    setSpot({ slide, smooth: true })
  }, [])
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const back = () => setSpot({ slide: location.hash.slice(1), smooth: false })
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, [])

  // On another page you start at the slide you came for. On the same one, you scroll to it.
  const first = page[0].id
  const was = useRef('')
  useLayoutEffect(() => {
    const isNew = was.current !== first
    was.current = first
    const isTop = !spot.slide || spot.slide === first
    if (!isNew) return showPart(spot.slide || first, spot.smooth ? 'smooth' : 'instant')
    scroller.current!.scrollTo({ top: 0, behavior: 'instant' })
    if (isTop) return
    // The page only gets its full height after it has been measured, a moment from now.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => showPart(spot.slide, 'instant'))
    })
    return () => cancelAnimationFrame(frame)
  }, [spot, first])

  const { logo } = site
  useEffect(() => {
    if (logo) putOnTab(logo).catch(() => {}) // then ours stays
  }, [logo])

  // The header makes room while you scroll down.
  useEffect(() => {
    const view = scroller.current!
    const isDown = wayDown()
    const look = () =>
      view.closest('.studio')!.toggleAttribute('data-down', isDown(view.scrollTop, view.scrollHeight - view.clientHeight))
    view.addEventListener('scroll', look, { passive: true })
    return () => view.removeEventListener('scroll', look)
  }, [])

  return (
    <div className={logo ? 'studio trying visit own-logo' : 'studio trying visit'} style={shapeOf(logo)}>
      <main ref={scroller} className="page-scroll">
        <Website key={first} slides={page} things={site.things} phone={phone} still={site.still} onGo={goTo} />
        {logo && <MadeWith />}
      </main>
      <header>
        {logo ? (
          <OwnBrand logo={logo} name={name} first={pages[0][0].id} onGo={goTo} />
        ) : (
          <a className="brand glass" href="/" draggable={false}>
            <Logo alt="Made with doodle2code" />
          </a>
        )}
      </header>
      {pages.length > 1 && !site.hidePageButtons && (
        <nav className="web-pages glass" aria-label="Web pages">
          {pages.map(([{ id, name }]) => (
            <button key={id} type="button" aria-current={id === first ? 'page' : undefined} onClick={() => goTo(id)}>
              {name || 'Untitled'}
            </button>
          ))}
        </nav>
      )}
    </div>
  )
}
