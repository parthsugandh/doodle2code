import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import logo from '../assets/logo.svg'
import { ColorPicker } from '../draw/ColorPicker'
import { newHistory, record, redo, undo } from '../draw/history'
import { DEFAULT_THINNING, type InkPoint } from '../ink/stroke'
import { PageFrame } from '../page/PageFrame'
import { SlideGround } from '../page/SlideGround'
import { sizeOf, type Point } from '../shape/geometry'
import { Canvas } from './Canvas'
import { isUpright } from './dock'
import { PlayIcon } from './icons'
import { LinkLayer, type Pull } from './LinkLayer'
import { Palette } from './Palette'
import { pickCircled } from './circle'
import { LinkCard } from './LinkCard'
import { LinkTo } from './LinkTo'
import { linkName, linkOf, setLink, type LinkFrom } from './links'
import { useSaving, type Opened } from './save'
import { useSettings, type Tool } from './settings'
import {
  addSlide,
  changeSlide,
  copySlide,
  EMPTY_SITE,
  moveSlide,
  removeSlide,
  SAMPLE_SITE,
  slideToShow,
  stretchSlide,
  webPages,
  type Site,
} from './site'
import { SiteMenu } from './SiteMenu'
import { SlideStrip } from './SlideStrip'
import { Stage } from './Stage'
import { StretchHandle } from './StretchHandle'
import './studio.css'
import { ThingMenu } from './ThingMenu'
import { addStroke, kindOf, KINDS, thingAt, type Thing } from './things'
import { ThingView } from './ThingView'
import { Website } from './Website'

const TAP = 8 // page units; a mark smaller than this is a tap
const PAUSE = 900 // ms after a stroke before the menu and tools return, so they never get in the way

/** The whole app: the slide you are drawing, with the tools floating over it. */
export function Studio({ opened }: { opened: Opened }) {
  const [work, setWork] = useState(() => newHistory(opened.site))
  const [settings, change] = useSettings()
  const [tool, setTool] = useState<Tool>('pencil')
  const [chosenId, choose] = useState<number | null>(null)
  const [drawing, setDrawing] = useState(false)
  const [trying, setTrying] = useState(false)
  const [pull, setPull] = useState<Pull | null>(null)
  const [circling, setCircling] = useState(false)
  const [missed, setMissed] = useState(false)
  const [welcomed, setWelcomed] = useState(false) // the welcome shows once, for a few seconds
  // What you circled, or are giving a web address.
  const [linking, setLinking] = useState<Linking | null>(null)
  const [openSlide, setOpenSlide] = useState('')
  const [siteMenu, setSiteMenu] = useState<DOMRect | null>(null)
  const [colorAnchor, setColorAnchor] = useState<DOMRect | null>(null)
  const timer = useRef(0)
  const scroller = useRef<HTMLElement>(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  const site = work.present
  const saving = useSaving(opened, site)
  // Undo can take away the slide you are on, or the thing you chose.
  const slide = site.slides.find((s) => s.id === openSlide) ?? site.slides[0]
  const things = useMemo(
    () => site.things.filter((t) => t.slide === slide.id),
    [site.things, slide.id],
  )
  const pages = useMemo(() => webPages(site.slides), [site.slides])
  const page = pages.find((p) => p.includes(slide)) ?? pages[0]
  const chosen = things.find((t) => t.id === chosenId)
  const style = { color: settings.color, size: settings.size, thinning: DEFAULT_THINNING }

  /** Every change to the website goes through here, so that all of them can be undone. */
  const update = useCallback((change: (site: Site) => Site, gesture?: string) => {
    setWork((all) => record(all, change(all.present), gesture))
  }, [])
  const changeThing = useCallback(
    (thing: Thing, gesture?: string) =>
      update(
        (all) => ({ ...all, things: all.things.map((t) => (t.id === thing.id ? thing : t)) }),
        gesture,
      ),
    [update],
  )
  const closePull = useCallback(() => setPull(null), [])
  const closeSiteMenu = useCallback(() => setSiteMenu(null), [])
  const closeLinking = useCallback(() => setLinking(null), [])
  const chooseNothing = useCallback(() => choose(null), [])

  const open = useCallback((id: string) => {
    choose(null)
    setOpenSlide(id)
  }, [])

  /** As a visitor: scrolls to a slide on this web page, or opens the page it is on. */
  const goTo = useCallback(
    (id: string) => {
      if (page.some((s) => s.id === id)) showPart(id, 'smooth')
      open(id)
    },
    [page, open],
  )

  // A new slide starts at its top, and a web page at the slide you came for.
  const shown = trying ? page[0].id : slide.id
  const wanted = useRef(slide.id)
  useLayoutEffect(() => {
    wanted.current = slide.id
  }, [slide.id])
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ top: 0, behavior: 'instant' })
    if (!trying || wanted.current === shown) return
    // The page only gets its full height after it has been measured, a moment from now.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => showPart(wanted.current, 'instant'))
    })
    return () => cancelAnimationFrame(frame)
  }, [shown, trying])

  /** Undo or redo, and show the slide where it happened. */
  function step(move: typeof undo) {
    const next = move(work)
    setOpenSlide(slideToShow(site, next.present, slide.id))
    setWork(next)
  }

  /** Makes a new slide in some way, and opens it. */
  function addAnd(make: (site: Site) => { site: Site; id: string }) {
    const added = make(site)
    update(() => added.site)
    open(added.id)
  }

  function startOver(fresh: Site) {
    setSiteMenu(null)
    update(() => fresh)
    open(fresh.slides[0].id)
  }

  /** Replaces what is on this slide, and leaves the others alone. */
  function setThings(next: Thing[]) {
    update((all) => ({ ...all, things: [...all.things.filter((t) => t.slide !== slide.id), ...next] }))
  }

  function startDrawing() {
    setWelcomed(true)
    clearTimeout(timer.current)
    setDrawing(true)
  }

  function stopDrawing() {
    timer.current = window.setTimeout(() => setDrawing(false), PAUSE)
  }

  function circle(on: boolean) {
    setCircling(on)
    setMissed(false)
    if (on) choose(null)
  }

  /** Finds what was circled: something you drew, a part of the slide, or the logo. */
  function finishCircle(circled: Point[]) {
    setDrawing(false)
    if (circled.length === 0) return
    const found = pickCircled(circled, whatYouSee(slide.id))
    setMissed(!found)
    if (!found) return
    setCircling(false)
    setLinking({ from: found.from, anchor: anchorFor(found.from), typing: false })
  }

  function linkTo(from: LinkFrom, goesTo: string | null) {
    update((all) => setLink(all, from, goesTo))
    setLinking(null)
    setPull(null)
  }

  function finishStroke(points: InkPoint[]) {
    stopDrawing()
    const [x, y] = points[0]
    if (sizeOf(points.map((p) => [p[0], p[1]])) < TAP) {
      const tapped = thingAt(things, [x, y])
      // A tap chooses a thing. On the chosen thing it is a dot, such as an eye.
      if (tapped?.id !== chosen?.id || !tapped) return choose(tapped?.id ?? null)
    }
    const added = addStroke(things, chosen?.id ?? null, points, style, settings.finish, slide.id)
    setThings(added.things)
    choose(added.id)
    if (settings.recent[0] !== settings.color) {
      const others = settings.recent.filter((c) => c !== settings.color)
      change({ recent: [settings.color, ...others].slice(0, 20) })
    }
  }

  return (
    <div className={trying ? 'studio trying' : 'studio'}>
      <Stage circling={circling} onStart={startDrawing} onCircle={finishCircle}>
        <main ref={scroller} className="page-scroll">
          {trying ? (
            <Website key={shown} slides={page} things={site.things} onGo={goTo} />
          ) : (
            <>
              <PageFrame key={slide.id}>
                <Canvas
                  things={things}
                  style={style}
                  eraser={tool === 'eraser' && !circling ? settings.eraser / 2 : null}
                  onStart={startDrawing}
                  onStroke={finishStroke}
                  onErased={(left) => {
                    stopDrawing()
                    setThings(left)
                  }}
                >
                  {(shown) => (
                    <>
                      <SlideGround
                        ground={slide.ground}
                        height={slide.height}
                        links={slide.links}
                        onTap={chooseNothing}
                      />
                      {shown.map((thing) => (
                        <ThingView
                          key={thing.id}
                          thing={thing}
                          chosen={thing.id === chosenId && tool === 'pencil' && !circling}
                          drawing={thing.id === chosenId && drawing}
                          trying={false}
                          onChoose={choose}
                          onChange={changeThing}
                          linkName={linkName(site, thing.goesTo)}
                          onGo={goTo}
                          onPull={setPull}
                        />
                      ))}
                    </>
                  )}
                </Canvas>
              </PageFrame>
              <StretchHandle
                height={slide.height}
                onStretch={(height, gesture) =>
                  update((all) => stretchSlide(all, slide.id, height), gesture)
                }
              />
            </>
          )}
        </main>

        {!trying && (
          <button
            type="button"
            className="brand glass"
            aria-label="Your website"
            data-linked={site.logo ? '' : undefined}
            onClick={(event) => setSiteMenu(event.currentTarget.getBoundingClientRect())}
          >
            <img src={logo} alt="" />
            {!saving && <span className="unsaved">Not saved</span>}
          </button>
        )}
        {!trying && (
            <SlideStrip
              site={site}
              current={slide.id}
              onOpen={open}
              onAdd={() => addAnd((all) => addSlide(all, slide.id))}
              onCopy={(id) => addAnd((all) => copySlide(all, id))}
              onDelete={(id) => {
                const left = removeSlide(site, id)
                open(slideToShow(site, { ...left, things: site.things }, id))
                update(() => left)
              }}
              onMove={(id, to) => update((all) => moveSlide(all, id, to))}
              onChange={(id, part, gesture) => update((all) => changeSlide(all, id, part), gesture)}
            />
        )}
      </Stage>

      {/* The same logo in the finished website. It floats over every page, and goes where you linked it. */}
      {trying &&
        (site.logo ? (
          <LinkTo className="brand glass" goesTo={site.logo} onGo={goTo}>
            <img src={logo} alt="doodle2code" />
          </LinkTo>
        ) : (
          <div className="brand glass">
            <img src={logo} alt="doodle2code" />
          </div>
        ))}

      <button type="button" className="try glass" onClick={() => {
          choose(null)
          circle(false)
          setTrying(!trying)
        }}
      >
        {trying ? (
          'Keep drawing'
        ) : (
          <>
            <PlayIcon />
            See website
          </>
        )}
      </button>

      {trying && pages.length > 1 && !site.hidePageButtons && (
        <nav className="web-pages glass" aria-label="Web pages">
          {pages.map((p) => (
            <button
              key={p[0].id}
              type="button"
              aria-current={p === page ? 'page' : undefined}
              onClick={() => goTo(p[0].id)}
            >
              {p[0].name || 'Untitled'}
            </button>
          ))}
        </nav>
      )}

      {!trying && (
        <>
          {siteMenu && (
            <SiteMenu
              anchor={siteMenu}
              saving={saving}
              pageButtons={!site.hidePageButtons}
              onPageButtons={(shown) => update((all) => ({ ...all, hidePageButtons: !shown }))}
              onEmpty={() => startOver(EMPTY_SITE)}
              onSample={() => startOver(SAMPLE_SITE)}
              onClose={closeSiteMenu}
            />
          )}
          {!welcomed && !circling && !drawing && !linking && !pull && things.length === 0 && (
            <p
              className={`hint at-${settings.spot}`}
              onAnimationEnd={() => setWelcomed(true)}
            >
              Draw anything. It becomes your website.
            </p>
          )}
          {circling && !drawing && !linking && !pull && (
            <p className={`hint at-${settings.spot}`} role="status">
              {missed
                ? 'Nothing there. Circle a drawing, words or a picture.'
                : 'Circle anything to link it.'}
            </p>
          )}
          {chosen && !drawing && !pull && !linking && !circling && tool === 'pencil' && (
            <ThingMenu
              key={chosen.id}
              thing={chosen}
              places={site.slides.filter((s) => s.id !== slide.id)}
              settings={settings}
              onSettings={change}
              onChange={changeThing}
              onDelete={() =>
                update((all) => ({ ...all, things: all.things.filter((t) => t.id !== chosen.id) }))
              }
            />
          )}
          <Palette
            tool={tool}
            settings={settings}
            tucked={drawing || pull !== null}
            circling={circling}
            onCircling={circle}
            canUndo={work.past.length > 0}
            canRedo={work.future.length > 0}
            onTool={(next) => {
              circle(false)
              setTool(next)
            }}
            onChange={change}
            onUndo={() => step(undo)}
            onRedo={() => step(redo)}
            onMoreColors={setColorAnchor}
          />
          {pull && (
            <LinkLayer
              pull={pull}
              site={site}
              current={'logo' in pull.from ? null : slide.id}
              goesTo={linkOf(site, pull.from)}
              onLink={(place) => linkTo(pull.from, place)}
              onWeb={() => {
                setLinking({ from: pull.from, anchor: anchorFor(pull.from), typing: true })
                setPull(null)
              }}
              onLinkNew={() => {
                update((all) => {
                  const added = addSlide(all, undefined, true)
                  return setLink(added.site, pull.from, added.id)
                })
                setPull(null)
              }}
              onClose={closePull}
            />
          )}
          {linking && (
            <LinkCard
              name={describe(site, linking.from)}
              anchor={linking.anchor}
              typing={linking.typing}
              goesTo={linkOf(site, linking.from)}
              goesToName={linkName(site, linkOf(site, linking.from))}
              onLink={(goesTo) => linkTo(linking.from, goesTo)}
              onPage={() => {
                const { left, width, top } = linking.anchor
                setPull({ from: linking.from, x: left + width / 2, y: top, pointerId: null })
                setLinking(null)
              }}
              onClose={closeLinking}
            />
          )}
          {colorAnchor && (
            <ColorPicker
              title="Ink"
              beside={isUpright(settings.spot)}
              anchor={colorAnchor}
              color={settings.color}
              presets={settings.presets}
              recent={settings.recent}
              onPick={(color) => change({ color })}
              onPresets={(presets) => change({ presets })}
              onClose={() => setColorAnchor(null)}
            />
          )}
        </>
      )}
    </div>
  )
}

type Linking = { from: LinkFrom; anchor: DOMRect; typing: boolean }

function describe(site: Site, from: LinkFrom): string {
  if ('logo' in from) return 'Floating logo'
  if (!('thing' in from)) return from.name
  const thing = site.things.find((t) => t.id === from.thing)
  if (!thing) return 'Link'
  const kind = kindOf(thing)
  return kind === 'button' && thing.words ? thing.words : KINDS[kind]
}

/** Where something is on screen. Text counts as wide as its words, not as its whole line. */
function onScreen(element: Element): DOMRect {
  if (element.firstElementChild) return element.getBoundingClientRect()
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect()
}

/** Everything you can circle, and where it is on the screen. What lies on top comes last. */
function whatYouSee(slide: string): { from: LinkFrom; box: DOMRect }[] {
  const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)]
  return [
    ...all('.canvas [data-part]').map((e) => ({
      from: { slide, part: e.dataset.part!, name: e.dataset.name! },
      box: onScreen(e),
    })),
    ...all('.canvas [data-thing]').map((e) => ({
      from: { thing: Number(e.dataset.thing) },
      box: e.getBoundingClientRect(),
    })),
    ...all('.stage .brand').map((e) => ({ from: { logo: true } as const, box: e.getBoundingClientRect() })),
  ]
}

const CARD = 330 // px of height that the link card needs

/** Points the link card at a thing or, when that is too big to sit next to, at its middle. */
function anchorFor(from: LinkFrom): DOMRect {
  const element = document.querySelector(
    'logo' in from
      ? '.stage .brand'
      : 'thing' in from
        ? `.canvas [data-thing="${from.thing}"]`
        : `.canvas [data-part="${from.part}"]`,
  )
  if (!element) return new DOMRect(innerWidth / 2, innerHeight / 3, 0, 0)
  const box = onScreen(element)
  const fits = box.top > innerHeight / 2 ? box.top > CARD : innerHeight - box.bottom > CARD
  if (fits) return box
  const middle = Math.max(80, Math.min(box.top + box.height / 2, innerHeight - 80))
  return new DOMRect(box.left + box.width / 2, middle, 0, 0)
}

/** Goes by the layout, not by what is on screen, because the page may still be sliding in. */
function showPart(id: string, behavior: ScrollBehavior) {
  const part = document.getElementById(id)
  const sheet = part?.offsetParent
  if (!part || !(sheet instanceof HTMLElement)) return
  const zoom = (sheet.parentElement?.clientWidth ?? sheet.offsetWidth) / sheet.offsetWidth
  sheet.closest('.page-scroll')?.scrollTo({ top: part.offsetTop * zoom, behavior })
}
