import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import logo from '../assets/logo.svg'
import { ColorPicker } from '../draw/ColorPicker'
import { newHistory, record, redo, undo } from '../draw/history'
import { DEFAULT_THINNING, type InkPoint } from '../ink/stroke'
import { BlankPage } from '../page/BlankPage'
import { PageFrame } from '../page/PageFrame'
import { SamplePage } from '../page/SamplePage'
import { sizeOf } from '../shape/geometry'
import { Canvas } from './Canvas'
import { isUpright } from './dock'
import { PlayIcon } from './icons'
import { LinkLayer, type Pull } from './LinkLayer'
import { PageTabs } from './PageTabs'
import { Palette } from './Palette'
import { useSettings, type Tool } from './settings'
import {
  addPage,
  changedPage,
  HOME,
  link,
  NEW_SITE,
  placesIn,
  removePage,
  splitPlace,
  type Site,
} from './site'
import './studio.css'
import { ThingMenu } from './ThingMenu'
import { addStroke, thingAt, type Thing } from './things'
import { ThingView } from './ThingView'

const TAP = 8 // page units; a mark smaller than this is a tap
const PAUSE = 900 // ms after a stroke before the menu and tools return, so they never get in the way

/** The whole app: your website, with the tools floating over it. */
export function Studio() {
  const [work, setWork] = useState(() => newHistory(NEW_SITE))
  const [settings, change] = useSettings()
  const [tool, setTool] = useState<Tool>('pencil')
  const [chosenId, choose] = useState<number | null>(null)
  const [drawing, setDrawing] = useState(false)
  const [trying, setTrying] = useState(false)
  const [pull, setPull] = useState<Pull | null>(null)
  const [openPage, setOpenPage] = useState(HOME)
  const [colorAnchor, setColorAnchor] = useState<DOMRect | null>(null)
  const timer = useRef(0)
  const scroller = useRef<HTMLElement>(null)
  const sectionToShow = useRef<string | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const site = work.present
  // Undo can take away the page you are on, or the thing you chose.
  const page = site.pages.find((p) => p.id === openPage) ?? site.pages[0]
  const things = useMemo(() => site.things.filter((t) => t.page === page.id), [site.things, page.id])
  const chosen = things.find((t) => t.id === chosenId)
  const places = placesIn(site.pages)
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
  const chooseNothing = useCallback(() => choose(null), [])

  const goTo = useCallback(
    (place: string) => {
      const { page: id, section } = splitPlace(place)
      if (id === page.id) return scrollToPart(scroller.current, section, 'smooth')
      sectionToShow.current = section
      choose(null)
      setOpenPage(id)
    },
    [page.id],
  )
  const goHome = useCallback(() => goTo(HOME), [goTo])

  // After opening another page: start at its top, or at the part the link asked for.
  useLayoutEffect(() => {
    const section = sectionToShow.current
    sectionToShow.current = undefined
    scrollToPart(scroller.current, undefined, 'instant')
    if (!section) return
    // The page only gets its full height after it has been measured, a moment from now.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => scrollToPart(scroller.current, section, 'instant'))
    })
    return () => cancelAnimationFrame(frame)
  }, [page.id])

  /** Undo or redo, and show the page where it happened. */
  function step(move: typeof undo) {
    const next = move(work)
    const changed = changedPage(site, next.present)
    if (changed) setOpenPage(changed)
    setWork(next)
  }

  /** Replaces what is on this page, and leaves the other pages alone. */
  function setThings(next: Thing[]) {
    update((all) => ({ ...all, things: [...all.things.filter((t) => t.page !== page.id), ...next] }))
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
    const added = addStroke(things, chosen?.id ?? null, points, style, settings.finish, page.id)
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
        <PageFrame key={page.id}>
          <Canvas
            things={things}
            style={style}
            eraser={tool === 'eraser' ? settings.eraser / 2 : null}
            disabled={trying}
            onStart={startDrawing}
            onStroke={finishStroke}
            onErased={(left) => {
              stopDrawing()
              setThings(left)
            }}
          >
            {(shown) => (
              <>
                {page.id === HOME ? (
                  <SamplePage onTap={chooseNothing} />
                ) : (
                  <BlankPage name={page.name} onTap={chooseNothing} onHome={goHome} />
                )}
                {shown.map((thing) => (
                  <ThingView
                    key={thing.id}
                    thing={thing}
                    chosen={thing.id === chosenId && tool === 'pencil'}
                    drawing={thing.id === chosenId && drawing}
                    trying={trying}
                    onChoose={choose}
                    onChange={changeThing}
                    linkName={places.find((p) => p.id === thing.goesTo)?.name ?? null}
                    onGo={goTo}
                    onPull={setPull}
                  />
                ))}
              </>
            )}
          </Canvas>
        </PageFrame>
      </main>

      <div className="brand glass">
        <img src={logo} alt="Doodle2Code" />
      </div>
      <button type="button" className="try glass" onClick={() => setTrying(!trying)}>
        {trying ? (
          'Keep drawing'
        ) : (
          <>
            <PlayIcon />
            Try it
          </>
        )}
      </button>

      {!trying && (
        <>
          {site.pages.length > 1 && (
            <PageTabs
              pages={site.pages}
              current={page.id}
              onOpen={goTo}
              onRename={(id, name) =>
                update(
                  (all) => ({ ...all, pages: all.pages.map((p) => (p.id === id ? { ...p, name } : p)) }),
                  `name ${id}`,
                )
              }
              onDelete={(id) => {
                setOpenPage(HOME)
                update((all) => removePage(all, id))
              }}
            />
          )}
          {things.length === 0 && !drawing && (
            <p className={`hint at-${settings.spot}`}>
              Draw anything. It becomes your website.
            </p>
          )}
          {chosen && !drawing && !pull && tool === 'pencil' && (
            <ThingMenu
              key={chosen.id}
              thing={chosen}
              places={places.filter((p) => p.id !== page.id)}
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
              pages={site.pages}
              currentPage={page.id}
              goesTo={chosen?.goesTo ?? null}
              onLink={(place) => {
                update((all) => link(all, pull.thingId, place))
                setPull(null)
              }}
              onLinkNew={() => {
                update((all) => {
                  const added = addPage(all)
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

function scrollToPart(scroller: HTMLElement | null, section: string | undefined, behavior: ScrollBehavior) {
  if (section) document.getElementById(section)?.scrollIntoView({ behavior })
  else scroller?.scrollTo({ top: 0, behavior })
}
