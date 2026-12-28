import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import logo from '../assets/logo.svg'
import { ColorPicker } from '../draw/ColorPicker'
import { newHistory, record, redo, undo } from '../draw/history'
import { DEFAULT_THINNING, type InkPoint } from '../ink/stroke'
import { PageFrame } from '../page/PageFrame'
import { SlideGround } from '../page/SlideGround'
import { sizeOf } from '../shape/geometry'
import { Canvas } from './Canvas'
import { isUpright } from './dock'
import { PlayIcon } from './icons'
import { LinkLayer, type Pull } from './LinkLayer'
import { Palette } from './Palette'
import { useSaving, type Opened } from './save'
import { useSettings, type Tool } from './settings'
import {
  addSlide,
  changeSlide,
  copySlide,
  EMPTY_SITE,
  link,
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
import { StretchHandle } from './StretchHandle'
import './studio.css'
import { ThingMenu } from './ThingMenu'
import { addStroke, thingAt, type Thing } from './things'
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
    clearTimeout(timer.current)
    setDrawing(true)
  }

  function stopDrawing() {
    timer.current = window.setTimeout(() => setDrawing(false), PAUSE)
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
      <main ref={scroller} className="page-scroll">
        {trying ? (
          <Website key={shown} slides={page} things={site.things} onGo={goTo} />
        ) : (
          <>
            <PageFrame key={slide.id}>
              <Canvas
                things={things}
                style={style}
                eraser={tool === 'eraser' ? settings.eraser / 2 : null}
                onStart={startDrawing}
                onStroke={finishStroke}
                onErased={(left) => {
                  stopDrawing()
                  setThings(left)
                }}
              >
                {(shown) => (
                  <>
                    <SlideGround ground={slide.ground} height={slide.height} onTap={chooseNothing} />
                    {shown.map((thing) => (
                      <ThingView
                        key={thing.id}
                        thing={thing}
                        chosen={thing.id === chosenId && tool === 'pencil'}
                        drawing={thing.id === chosenId && drawing}
                        trying={false}
                        onChoose={choose}
                        onChange={changeThing}
                        linkName={nameOf(site, thing.goesTo)}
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

      <button type="button" className="try glass" onClick={() => {
          choose(null)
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

      {trying && pages.length > 1 && (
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
          <button
            type="button"
            className="brand glass"
            aria-label="Your website"
            onClick={(event) => setSiteMenu(event.currentTarget.getBoundingClientRect())}
          >
            <img src={logo} alt="" />
            {!saving && <span className="unsaved">Not saved</span>}
          </button>
          {siteMenu && (
            <SiteMenu
              anchor={siteMenu}
              saving={saving}
              onEmpty={() => startOver(EMPTY_SITE)}
              onSample={() => startOver(SAMPLE_SITE)}
              onClose={closeSiteMenu}
            />
          )}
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
          {things.length === 0 && !drawing && (
            <p className={`hint at-${settings.spot}`}>
              Draw anything. It becomes your website.
            </p>
          )}
          {chosen && !drawing && !pull && tool === 'pencil' && (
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
            canUndo={work.past.length > 0}
            canRedo={work.future.length > 0}
            onTool={setTool}
            onChange={change}
            onUndo={() => step(undo)}
            onRedo={() => step(redo)}
            onMoreColors={setColorAnchor}
          />
          {pull && (
            <LinkLayer
              pull={pull}
              site={site}
              current={slide.id}
              goesTo={chosen?.goesTo ?? null}
              onLink={(place) => {
                update((all) => link(all, pull.thingId, place))
                setPull(null)
              }}
              onLinkNew={() => {
                update((all) => {
                  const added = addSlide(all, undefined, true)
                  return link(added.site, pull.thingId, added.id)
                })
                setPull(null)
              }}
              onClose={closePull}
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

function nameOf(site: Site, id: string | null) {
  const slide = site.slides.find((s) => s.id === id)
  return slide ? slide.name || 'Untitled' : null
}

/** Goes by the layout, not by what is on screen, because the page may still be sliding in. */
function showPart(id: string, behavior: ScrollBehavior) {
  const part = document.getElementById(id)
  const sheet = part?.offsetParent
  if (!part || !(sheet instanceof HTMLElement)) return
  const zoom = (sheet.parentElement?.clientWidth ?? sheet.offsetWidth) / sheet.offsetWidth
  sheet.closest('.page-scroll')?.scrollTo({ top: part.offsetTop * zoom, behavior })
}
