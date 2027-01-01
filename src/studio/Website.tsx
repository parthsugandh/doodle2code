import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { arrivesAs, markSample } from '../motion/arrivals'
import { watchArrivals } from '../motion/arrive.js'
import { followRoutes } from '../motion/route.js'
import { letStay } from '../motion/stay'
import '../motion/arrive.css'
import { PageFrame } from '../page/PageFrame'
import { SlideGround } from '../page/SlideGround'
import { paletteOf, startsCovered } from './designs'
import { fontsOf, fontsReady, haveFonts } from './fonts'
import { sizeOfText } from './measure'
import { PHONE_WIDTH, phoneSlide } from './phone'
import { colorBefore, isFree, liesOver, PAGE_WIDTH, type Slide } from './site'
import type { Thing } from './things'
import { ThingView } from './ThingView'

type Props = {
  slides: Slide[]
  things: Thing[]
  phone: boolean // rearranged for a small screen
  still?: boolean // nothing arrives while you scroll
  onGo: (slide: string) => void
  onFill?: (slide: string) => void // only for who makes it: back to a slide that is still empty
}

const nothing = () => {}
const PATIENCE = 1500 // ms to wait for fonts; without internet they may never come

/** One web page of the finished website: its slides, joined without a gap. */
export function Website({ slides, things, phone, still, onGo, onFill }: Props) {
  const fonts = useMemo(() => fontsOf(things.filter((t) => slides.some((s) => s.id === t.slide))), [slides, things])
  // Words can only be given a place on a phone once their letters are there.
  const [measurable, setMeasurable] = useState(false)
  useLayoutEffect(() => {
    if (!phone || measurable) return
    let here = true
    // With the fonts there already, this is done before anything shows.
    const wait = haveFonts(fonts) ? Promise.resolve() : Promise.race([fontsReady(fonts), new Promise((done) => setTimeout(done, PATIENCE))])
    void wait.then(() => here && setMeasurable(true))
    return () => {
      here = false
    }
  }, [phone, measurable, fonts])

  const views = (some: Thing[]) =>
    some.map((thing) => (
      <ThingView
        key={thing.id}
        thing={thing}
        trying
        arrives={arrivesAs(thing, { still })}
        chosen={false}
        drawing={false}
        onGo={onGo}
        onChoose={nothing}
        onChange={nothing}
      />
    ))
  const asDrawn = (slide: Slide) => (
    <>
      <SlideGround
        ground={slide.ground}
        height={slide.height}
        design={slide.design}
        before={colorBefore(slides, slide)}
        backdrop={slide.backdrop}
        links={slide.links}
        words={slide.words}
        pictures={slide.pictures}
        widths={slide.widths}
        onGo={onGo}
      />
      {views(things.filter((thing) => thing.slide === slide.id))}
    </>
  )
  const placed = useMemo(
    () => (phone && measurable ? slides.map((slide, i) => phoneSlide(slide, things, sizeOfText, i === 0)) : null),
    [phone, measurable, slides, things],
  )

  const onPhone = (slide: Slide, i: number) => {
    const small = placed?.[i]
    if (!small) {
      const by = PHONE_WIDTH / PAGE_WIDTH
      return (
        <div style={{ height: slide.height * by }}>
          <div className="as-drawn" style={{ width: PAGE_WIDTH, scale: by }}>
            {asDrawn(slide)}
          </div>
        </div>
      )
    }
    const isSample = slide.ground !== 'empty'
    return (
      <>
        <SlideGround
          ground={slide.ground}
          height={isSample ? 0 : small.height}
          design={slide.design}
          before={colorBefore(slides, slide)}
          links={slide.links}
          words={slide.words}
          pictures={slide.pictures}
          widths={slide.widths}
          phone
          added={
            isSample && small.things.length > 0 && (
              <div className="added" style={{ height: small.height }}>
                {views(small.things)}
              </div>
            )
          }
          onGo={onGo}
        />
        {!isSample && views(small.things)}
      </>
    )
  }

  // Before the first picture of it, or you would see everything for a moment.
  const first = useRef<HTMLElement>(null)
  const ready = !phone || placed !== null
  useLayoutEffect(() => {
    const sheet = first.current?.parentElement
    if (!sheet || !ready || still) return
    for (const art of sheet.querySelectorAll<SVGElement>('.slide-art')) {
      const slide = slides.find(({ id }) => id === art.closest('.slide')!.id)
      if (art.closest('[data-over]')) continue // not there at all
      if (!startsCovered(slide?.design?.art ?? '')) art.dataset.arrives = 'mosaic'
    }
    for (const ground of sheet.querySelectorAll('.ground')) markSample(ground)
    // Opening goes through a curtain of tiles. It starts when they fall, or you would miss it.
    let stop = () => {}
    const start = setTimeout(() => (stop = watchArrivals(sheet)), document.querySelector('.curtain') ? 320 : 0)
    return () => {
      clearTimeout(start)
      stop()
    }
  }, [ready, still, slides])

  useLayoutEffect(() => {
    const sheet = first.current?.parentElement
    if (sheet && ready) return followRoutes(sheet)
  }, [ready, slides, things])

  useLayoutEffect(() => {
    const sheet = first.current?.parentElement
    if (sheet && ready && !still) return letStay(sheet)
  }, [ready, still, slides])

  return (
    <PageFrame width={phone ? PHONE_WIDTH : PAGE_WIDTH}>
      {slides.map((slide, i) => (
        <section
          key={slide.id}
          ref={i === 0 ? first : undefined}
          id={slide.id}
          className="slide"
          aria-label={slide.name}
          data-over={!phone && !still && liesOver(slides[i - 1], slide, things) ? '' : undefined}
          data-stays={slide.stays && !still ? '' : undefined}
          style={{
            visibility: phone && !measurable ? 'hidden' : undefined,
            // Cards that slide over this one have no ground of their own, so its color goes on below it.
            boxShadow: slide.stays && !still && slide.design ? `0 ${slide.height}px ${paletteOf(slide.design).paper}` : undefined,
          }}
        >
          {phone ? onPhone(slide, i) : asDrawn(slide)}
          {onFill && !slide.design && isFree({ slides, things }, slide.id) && (
            <div className="still-empty">
              <h2>This slide is still empty</h2>
              <p>Visitors see a blank page here.</p>
              <button type="button" onClick={() => onFill(slide.id)}>
                Choose a template
              </button>
            </div>
          )}
        </section>
      ))}
    </PageFrame>
  )
}
