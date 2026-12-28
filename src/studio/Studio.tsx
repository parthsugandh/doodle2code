import { useCallback, useEffect, useRef, useState } from 'react'
import logo from '../assets/logo.svg'
import { ColorPicker } from '../draw/ColorPicker'
import { emptyHistory, record, redo, undo } from '../draw/history'
import { DEFAULT_THINNING, type InkPoint } from '../ink/stroke'
import { PageFrame } from '../page/PageFrame'
import { SamplePage } from '../page/SamplePage'
import { sizeOf } from '../shape/geometry'
import { Canvas } from './Canvas'
import { isUpright } from './dock'
import { PlayIcon } from './icons'
import { Palette } from './Palette'
import { useSettings, type Tool } from './settings'
import './studio.css'
import { ThingMenu } from './ThingMenu'
import { addStroke, thingAt, type Thing } from './things'
import { ThingView } from './ThingView'

const TAP = 8 // page units; a mark smaller than this is a tap
const PAUSE = 900 // ms after a stroke before the menu and tools return, so they never get in the way

/** The whole app: one page, with the tools floating over it. */
export function Studio() {
  const [page, setPage] = useState(emptyHistory<Thing>)
  const [settings, change] = useSettings()
  const [tool, setTool] = useState<Tool>('pencil')
  const [chosenId, choose] = useState<number | null>(null)
  const [drawing, setDrawing] = useState(false)
  const [trying, setTrying] = useState(false)
  const [colorAnchor, setColorAnchor] = useState<DOMRect | null>(null)
  const timer = useRef(0)

  useEffect(() => () => clearTimeout(timer.current), [])

  const things = page.present
  const chosen = things.find((t) => t.id === chosenId) // undo can take it away
  const style = { color: settings.color, size: settings.size, thinning: DEFAULT_THINNING }

  const changeThing = useCallback((thing: Thing, gesture?: string) => {
    setPage((all) =>
      record(all, all.present.map((t) => (t.id === thing.id ? thing : t)), gesture),
    )
  }, [])
  const chooseNothing = useCallback(() => choose(null), [])
  const goTo = useCallback((section: string) => {
    document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' })
  }, [])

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
    const added = addStroke(things, chosen?.id ?? null, points, style, settings.finish)
    setPage((all) => record(all, added.things))
    choose(added.id)
    if (settings.recent[0] !== settings.color) {
      const others = settings.recent.filter((c) => c !== settings.color)
      change({ recent: [settings.color, ...others].slice(0, 20) })
    }
  }

  return (
    <div className={trying ? 'studio trying' : 'studio'}>
      <main className="page-scroll">
        <PageFrame>
          <Canvas
            things={things}
            style={style}
            eraser={tool === 'eraser' ? settings.eraser / 2 : null}
            disabled={trying}
            onStart={startDrawing}
            onStroke={finishStroke}
            onErased={(left) => {
              stopDrawing()
              setPage((all) => record(all, left))
            }}
          >
            {(shown) => (
              <>
                <SamplePage onTap={chooseNothing} />
                {shown.map((thing) => (
                  <ThingView
                    key={thing.id}
                    thing={thing}
                    chosen={thing.id === chosenId && tool === 'pencil'}
                    trying={trying}
                    onChoose={choose}
                    onChange={changeThing}
                    onGo={goTo}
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
          {things.length === 0 && !drawing && (
            <p className={`hint at-${settings.spot}`}>
              Draw a button anywhere on this page
            </p>
          )}
          {chosen && !drawing && tool === 'pencil' && (
            <ThingMenu
              key={chosen.id}
              thing={chosen}
              settings={settings}
              onSettings={change}
              onChange={changeThing}
              onDelete={() =>
                setPage((all) => record(all, all.present.filter((t) => t.id !== chosen.id)))
              }
            />
          )}
          <Palette
            tool={tool}
            settings={settings}
            tucked={drawing}
            canUndo={page.past.length > 0}
            canRedo={page.future.length > 0}
            onTool={setTool}
            onChange={change}
            onUndo={() => setPage(undo)}
            onRedo={() => setPage(redo)}
            onMoreColors={setColorAnchor}
          />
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
