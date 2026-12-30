import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from 'react'
import { ColorPicker } from '../draw/ColorPicker'
import { newHistory, record, redo, undo } from '../draw/history'
import { Segments } from '../draw/Popover'
import type { Point } from '../shape/geometry'
import type { Detail } from '../shape/shapes.worker'
import {
  addKnot,
  boxOfShapes,
  dropKnot,
  flatten,
  isInside,
  isSmooth,
  knotsToShow,
  moveShape,
  nearestOn,
  newId,
  pullHandle,
  pullKnot,
  shapeBox,
  turnKnot,
  within,
  writePath,
  type Box,
  type Shape,
  type Spot,
} from '../shape/vector'
import { traceAgain, type Captured } from './capture'
import { CopyIcon, CornerIcon, CurveIcon, DeleteIcon, FrontIcon, RedoIcon, UndoIcon } from './icons'
import { PlainButton } from './Palette'
import type { Settings } from './settings'
import './reshape.css'

type Props = {
  start: Captured
  place: { left: number; top: number; zoom: number } // where the slide is on the screen, so that it all grows out of its own spot
  paper: string // what lies behind it on the slide
  near: Box | null // the part you circled, when that was not everything
  palette: Pick<Settings, 'presets' | 'recent'>
  onPresets: (presets: string[]) => void
  onDone: (shapes: Shape[]) => Promise<boolean> // whether it could be kept
  onClose: () => void
}

type View = { x: number; y: number; zoom: number }
type Side = 'into' | 'out'
type Drag =
  | { kind: 'knot'; spot: Spot; shape: Shape; shown: Set<number> }
  | { kind: 'handle'; spot: Spot; shape: Shape; side: Side }
  | { kind: 'move'; shapes: Map<number, Shape>; onLine: (Spot & { t: number }) | null }
  | { kind: 'size' | 'turn'; shapes: Map<number, Shape>; box: Box }
  | { kind: 'loop'; points: Point[] }

const DETAILS: Record<Detail, string> = { simple: 'Simple', medium: 'Medium', fine: 'Fine' }
const ROOM = { top: 92, side: 44, bottom: 152 } // px around it when it opens
const REACH = { mouse: 9, pen: 14, touch: 22 } as Record<string, number> // px a point may be away from where you press
const APART = 17 // px between two points, or you could not tell them apart
const SLOP = 4 // px a press may slip and still be a tap
const MOST_ZOOM = 40
const HANDLE = 20 // px from the box to the round buttons on it
const DOUBLE = 320 // ms

/** Everything you circled as shapes, on a sheet of its own. Pull a point, and the shape follows. */
export function Reshape(props: Props) {
  const { start, place, paper, near, palette, onDone, onClose } = props
  const [work, setWork] = useState(() => newHistory(start.shapes))
  const shapes = work.present
  const [chosen, choose] = useState<ReadonlySet<number>>(() => new Set(near ? within(start.shapes, near) : []))
  const [spot, setSpot] = useState<Spot | null>(null)
  const [view, setView] = useState<View>({ x: place.left, y: place.top, zoom: place.zoom })
  const [loop, setLoop] = useState<Point[] | null>(null)
  const [coloring, setColoring] = useState<DOMRect | null>(null)
  const [detail, setDetail] = useState(start.detail)
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [pressing, setPressing] = useState(false)
  const art = useRef<SVGSVGElement>(null)
  const drag = useRef<{ from: Point; at: Point; far: boolean; name: string; what: Drag; id: number; before: typeof work } | null>(null)
  const fingers = useRef(new Map<number, Point>())
  const pinch = useRef<{ middle: Point; wide: number; view: View } | null>(null)
  const lastTap = useRef({ time: -Infinity, at: [0, 0] as Point })
  const frame = useRef(0)
  const glide = useRef(0)

  const all = useMemo(() => boxOfShapes(start.shapes), [start])
  const picked = useMemo(() => shapes.filter(({ id }) => chosen.has(id)), [shapes, chosen])
  const only = picked.length === 1 ? picked[0] : null
  const shown = useMemo(() => {
    const all = only?.lines.map((line) => knotsToShow(line, APART / view.zoom)) ?? []
    if (spot) all[spot.line]?.add(spot.knot) // also when you pull it on top of another one
    return all
  }, [only, view.zoom, spot])
  const box = useMemo(() => (picked.length > 0 ? boxOfShapes(picked) : null), [picked])
  const knot = spot && only?.lines[spot.line]?.knots[spot.knot]

  const change = useCallback((make: (all: Shape[]) => Shape[], gesture?: string) => setWork((w) => record(w, make(w.present), gesture)), [])
  const changeOnly = (next: Shape, gesture?: string) => change((all) => all.map((s) => (s.id === next.id ? next : s)), gesture)

  /** Moves what you look at to somewhere else, smoothly. */
  const glideTo = useCallback((to: View, then?: () => void) => {
    cancelAnimationFrame(glide.current)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setView(to)
      then?.()
      return
    }
    let from: View | undefined
    let began = 0
    const step = (now: number) => {
      began ||= now
      const t = Math.min(1, (now - began) / 460)
      const ease = 1 - (1 - t) ** 4
      setView((current) => {
        from ??= current
        const zoom = from.zoom * (to.zoom / from.zoom) ** ease
        // Keeps the spot still that both have in the same place, so that it grows in a straight line.
        const share = to.zoom === from.zoom ? ease : (zoom - from.zoom) / (to.zoom - from.zoom)
        return { zoom, x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
      })
      if (t < 1) glide.current = requestAnimationFrame(step)
      else then?.()
    }
    glide.current = requestAnimationFrame(step)
  }, [])

  // Without a shape in the part you circled, there would be nothing to see there.
  const first = useRef(near && chosen.size > 0 ? near : all)
  useLayoutEffect(() => {
    glideTo(fit(first.current))
    return () => cancelAnimationFrame(glide.current)
  }, [glideTo])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function leave(then: () => void) {
    if (leaving) return
    setLeaving(true)
    choose(new Set())
    setSpot(null)
    setColoring(null)
    glideTo({ x: place.left, y: place.top, zoom: place.zoom }, then)
  }

  async function finish() {
    // Words that you left alone stay words. A picture that was traced is something new.
    if (shapes === start.shapes && start.sources.size === 0) return leave(onClose)
    setBusy(true)
    if (await onDone(shapes)) leave(onClose)
    else setBusy(false)
  }

  const toArt = ([x, y]: Point): Point => [(x - view.x) / view.zoom, (y - view.y) / view.zoom]
  const toScreen = ([x, y]: Point): Point => [x * view.zoom + view.x, y * view.zoom + view.y]
  const corners = box && buttonsOn(box, toScreen)
  const outline = only ? writePath(moveShape(only, toScreen).lines) : ''

  /** What is under your finger. Points go before shapes, and a finger may miss them by more than a mouse. */
  function whatIsAt(at: Point, type: string, target: Element): Drag {
    const reach = REACH[type] ?? REACH.touch
    const away = (p: Point) => Math.hypot(toScreen(p)[0] - at[0], toScreen(p)[1] - at[1])
    if (only && spot && knot) {
      for (const side of ['out', 'into'] as const) {
        const handle = knot[side]
        if (handle && away(handle) < reach && away(handle) <= away(knot.at)) return { kind: 'handle', spot, shape: only, side }
      }
    }
    if (only) {
      let best: { spot: Spot; far: number } | null = null
      only.lines.forEach(({ knots }, line) =>
        shown[line].forEach((i) => {
          const far = away(knots[i].at)
          if (far < reach && far < (best?.far ?? Infinity)) best = { spot: { line, knot: i }, far }
        }),
      )
      const found = best as { spot: Spot } | null
      if (found) return { kind: 'knot', spot: found.spot, shape: only, shown: shown[found.spot.line] }
    }
    const held = () => new Map(picked.map((shape) => [shape.id, shape]))
    if (box && corners) {
      for (const kind of ['size', 'turn'] as const) {
        if (Math.hypot(corners[kind][0] - at[0], corners[kind][1] - at[1]) < reach + 8) return { kind, shapes: held(), box }
      }
    }
    const id = shapeAt(at, target, type === 'mouse' ? 3 : reach / 2) ?? ringAround(shapes, toArt(at))
    if (id === null) return { kind: 'loop', points: [toArt(at)] }
    if (chosen.has(id)) {
      const near = only && nearestOn(only, toArt(at))
      return { kind: 'move', shapes: held(), onLine: near && near.away * view.zoom < reach / 1.6 ? near : null }
    }
    choose(new Set([id]))
    setSpot(null)
    return { kind: 'move', shapes: new Map(shapes.filter((s) => s.id === id).map((s) => [s.id, s])), onLine: null }
  }

  function letGo() {
    cancelAnimationFrame(frame.current)
    drag.current = null
    setLoop(null)
    setPressing(false)
  }

  function down(event: PointerEvent<SVGSVGElement>) {
    if (leaving || busy || event.button > 0) return
    cancelAnimationFrame(glide.current)
    const at: Point = [event.clientX, event.clientY]
    if (event.pointerType === 'touch') {
      if (drag.current && drag.current.id !== event.pointerId && !fingers.current.has(drag.current.id)) return // a palm, while the Pencil is busy
      fingers.current.set(event.pointerId, at)
      if (fingers.current.size === 2) {
        // A second finger means that you want to look closer, so what the first one did does not count.
        if (drag.current) setWork(drag.current.before)
        letGo()
        const [a, b] = [...fingers.current.values()]
        pinch.current = { middle: middle(a, b), wide: Math.hypot(a[0] - b[0], a[1] - b[1]), view }
        return
      }
      if (fingers.current.size > 2) return
    } else if (drag.current) {
      setWork(drag.current.before) // that was the palm, just before the Pencil
      letGo()
      fingers.current.clear()
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    const what = whatIsAt(at, event.pointerType, event.target as Element)
    if (what.kind === 'knot') setSpot(what.spot)
    drag.current = { from: at, at, far: false, name: `pull ${event.timeStamp}`, what, id: event.pointerId, before: work }
    setPressing(true)
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    const at: Point = [event.clientX, event.clientY]
    if (fingers.current.has(event.pointerId)) fingers.current.set(event.pointerId, at)
    if (pinch.current) {
      if (fingers.current.size < 2) return
      const { middle: from, wide, view: old } = pinch.current
      const [a, b] = [...fingers.current.values()]
      const now = middle(a, b)
      const zoom = limit(old.zoom * (Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(wide, 1)))
      setView({ zoom, x: now[0] - ((from[0] - old.x) / old.zoom) * zoom, y: now[1] - ((from[1] - old.y) / old.zoom) * zoom })
      return
    }
    const now = drag.current
    if (!now || now.id !== event.pointerId) return
    now.at = at
    now.far ||= Math.hypot(at[0] - now.from[0], at[1] - now.from[1]) > SLOP
    if (!now.far) return
    if (now.what.kind === 'loop') now.what.points.push(toArt(at))
    const straight = event.shiftKey
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => follow(now, straight))
  }

  /** At most once per screen refresh, however many times the Pencil reports. */
  function follow({ from, at, what, name }: NonNullable<typeof drag.current>, straight: boolean) {
    let by: Point = [(at[0] - from[0]) / view.zoom, (at[1] - from[1]) / view.zoom]
    if (straight) by = Math.abs(by[0]) > Math.abs(by[1]) ? [by[0], 0] : [0, by[1]]
    if (what.kind === 'loop') return setLoop([...what.points])
    if (what.kind === 'knot') return changeOnly(pullKnot(what.shape, what.spot, by, what.shown), name)
    if (what.kind === 'handle') {
      const [x, y] = what.shape.lines[what.spot.line].knots[what.spot.knot][what.side]!
      return changeOnly(pullHandle(what.shape, what.spot, what.side, [x + by[0], y + by[1]]), name)
    }
    const [remake, grow] = what.kind === 'move' ? [([x, y]: Point): Point => [x + by[0], y + by[1]], 1] : resized(what, toArt(from), toArt(at), straight)
    change((all) => all.map((shape) => (what.shapes.has(shape.id) ? moveShape(what.shapes.get(shape.id)!, remake, grow) : shape)), name)
  }

  function up(event: PointerEvent<SVGSVGElement>) {
    fingers.current.delete(event.pointerId)
    if (pinch.current) {
      if (fingers.current.size === 0) pinch.current = null
      return
    }
    const now = drag.current
    if (!now || now.id !== event.pointerId) return
    cancelAnimationFrame(frame.current)
    if (event.type === 'pointercancel') setWork(now.before)
    else if (now.far) {
      follow(now, event.shiftKey)
      if (now.what.kind === 'loop') {
        const outline = now.what.points
        choose(new Set(shapes.filter((shape) => isInside(center(shapeBox(shape)), outline)).map(({ id }) => id)))
        setSpot(null)
      }
    } else tap(now.what, now.at)
    letGo()
  }

  function tap(what: Drag, at: Point) {
    const twice = performance.now() - lastTap.current.time < DOUBLE && Math.hypot(at[0] - lastTap.current.at[0], at[1] - lastTap.current.at[1]) < 24
    lastTap.current = { time: twice ? -Infinity : performance.now(), at }
    if (what.kind === 'loop') {
      choose(new Set())
      setSpot(null)
      if (twice) glideTo(fit(all))
      return
    }
    if (what.kind !== 'move') return
    if (twice && box) return glideTo(fit(boxOfShapes([...what.shapes.values()])))
    if (what.onLine && only) {
      changeOnly(addKnot(only, what.onLine))
      setSpot({ line: what.onLine.line, knot: what.onLine.knot + 1 })
    } else setSpot(null)
  }

  const zoomAt = useCallback(([x, y]: Point, by: number) => {
    cancelAnimationFrame(glide.current)
    setView((old) => {
      const zoom = limit(old.zoom * by)
      return { zoom, x: x - ((x - old.x) / old.zoom) * zoom, y: y - ((y - old.y) / old.zoom) * zoom }
    })
  }, [])

  function wheel(event: WheelEvent) {
    if (leaving) return
    if (event.ctrlKey || event.metaKey) return zoomAt([event.clientX, event.clientY], Math.exp(-event.deltaY * 0.01))
    setView((old) => ({ ...old, x: old.x - event.deltaX, y: old.y - event.deltaY }))
  }
  // The browser would zoom the whole page, and React cannot stop that.
  useEffect(() => {
    const stop = (event: Event) => event.preventDefault()
    const element = art.current!
    element.addEventListener('wheel', stop, { passive: false })
    return () => element.removeEventListener('wheel', stop)
  }, [])

  function remove() {
    if (only && spot) {
      const left = dropKnot(only, spot)
      setSpot(null)
      return change((all) => all.flatMap((s) => (s.id !== only.id ? [s] : left ? [left] : [])))
    }
    change((all) => all.filter(({ id }) => !chosen.has(id)))
    choose(new Set())
  }

  function copy() {
    const by = 18 / view.zoom
    const copies = picked.map((shape) => ({ ...moveShape(shape, ([x, y]) => [x + by, y + by]), id: newId() }))
    change((all) => [...all, ...copies])
    choose(new Set(copies.map(({ id }) => id)))
    setSpot(null)
  }

  function step(way: typeof undo) {
    setWork(way)
    setSpot(null)
  }

  async function retrace(to: Detail) {
    if (busy || to === detail) return
    setBusy(true)
    const before = detail
    setDetail(to)
    try {
      const pictures = [...new Set(start.sources.values())]
      const again = await Promise.all(pictures.map((source) => traceAgain(source, to)))
      const now = new Map(pictures.map((source, i) => [source, again[i]]))
      const put = new Set<unknown>()
      // In the place of the first shape of that picture, so that what was in front stays in front.
      const next = start.shapes.flatMap((shape) => {
        const source = start.sources.get(shape.id)
        if (!source) return [shape]
        if (put.has(source)) return []
        put.add(source)
        return now.get(source)!.map((one) => ({ ...one, id: newId() }))
      })
      change(() => next)
      choose(new Set())
    } catch {
      setDetail(before)
    }
    setBusy(false)
  }

  const keys = useRef<(event: KeyboardEvent) => void>(undefined)
  useEffect(() => {
    keys.current = (event) => {
      if ((event.target as Element).closest('input, textarea, .popover') || document.querySelector('.reshape .popover')) return
      const key = event.key.toLowerCase()
      const nudge = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key]
      if (key === 'escape') {
        if (chosen.size > 0) choose(new Set())
        else if (work.past.length === 0) leave(onClose)
      } else if ((key === 'backspace' || key === 'delete') && chosen.size > 0) remove()
      else if ((event.metaKey || event.ctrlKey) && key === 'z') step(event.shiftKey ? redo : undo)
      else if ((event.metaKey || event.ctrlKey) && key === 'a') choose(new Set(shapes.map(({ id }) => id)))
      else if (nudge && chosen.size > 0) {
        const by = event.shiftKey ? 10 : 1
        const push = ([x, y]: Point): Point => [x + nudge[0] * by, y + nudge[1] * by]
        change((all) => all.map((shape) => (chosen.has(shape.id) ? moveShape(shape, push) : shape)), 'nudge')
      } else return
      event.preventDefault()
    }
  })
  useEffect(() => {
    const press = (event: KeyboardEvent) => keys.current!(event)
    addEventListener('keydown', press)
    return () => removeEventListener('keydown', press)
  }, [])

  const fill = picked[0]?.fill ?? picked[0]?.stroke ?? null
  const color = typeof fill === 'string' ? fill : (fill?.stops[0].color ?? '#14161c')
  const paint = (to: string) =>
    change(
      (all) =>
        all.map((shape) => {
          if (!chosen.has(shape.id)) return shape
          return shape.fill === null ? { ...shape, stroke: to } : { ...shape, fill: to, ...(shape.stroke && shape.stroke === shape.fill && { stroke: to }) }
        }),
      `color ${[...chosen].join()}`,
    )

  return (
    <div className={`reshape${leaving ? ' leaving' : ''}${pressing ? ' pressing' : ''}`} role="dialog" aria-label="Reshape">
      <div className="reshape-paper" style={{ background: paper }} />
      <svg
        ref={art}
        className="reshape-art"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={wheel}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g transform={`matrix(${view.zoom} 0 0 ${view.zoom} ${view.x} ${view.y})`}>
          {shapes.map((shape) => (
            <Drawn key={shape.id} shape={shape} />
          ))}
        </g>
        {!leaving && box && corners && (
          <g className="reshape-box">
            {['halo', undefined].map((name) => (
              <rect key={name ?? 'line'} className={name} x={corners.at[0]} y={corners.at[1]} width={corners.wide} height={corners.tall} rx="3" />
            ))}
          </g>
        )}
        {!leaving && only && (
          <g className="reshape-points">
            <path className="halo" d={outline} />
            <path className="reshape-line" d={outline} />
            {knot &&
              (['into', 'out'] as const).map((side) => {
                const handle = knot[side]
                if (!handle) return null
                const [[x1, y1], [x2, y2]] = [toScreen(knot.at), toScreen(handle)]
                return (
                  <g key={side} className="reshape-handle">
                    <line x1={x1} y1={y1} x2={x2} y2={y2} />
                    <circle cx={x2} cy={y2} r="5" />
                  </g>
                )
              })}
            {only.lines.map(({ knots }, line) =>
              [...shown[line]].map((i) => {
                const [x, y] = toScreen(knots[i].at)
                const isChosen = spot?.line === line && spot.knot === i
                const size = isChosen ? 6 : 4.5
                return (
                  <rect
                    key={`${line} ${i}`}
                    className={isChosen ? 'knot chosen-knot' : 'knot'}
                    x={x - size}
                    y={y - size}
                    width={size * 2}
                    height={size * 2}
                    rx={isSmooth(knots[i]) ? size : 1.5}
                  />
                )
              }),
            )}
          </g>
        )}
        {!leaving && corners && (
          <g className="reshape-grips">
            <circle cx={corners.size[0]} cy={corners.size[1]} r="8" />
            <g transform={`translate(${corners.turn[0]} ${corners.turn[1]})`}>
              <circle r="14" />
              <path d="M-5.500 0A5.500 5.500 0 014-3.800L6-1.800M6-6v4.200H1.800M5.500 0A5.500 5.500 0 01-4 3.800L-6 1.800M-6 6V1.800h4.200" />
            </g>
          </g>
        )}
        {loop && <path className="dots" d={`M${loop.map((p) => toScreen(p).join(' ')).join('L')}`} />}
      </svg>

      <header className="logo-bar glass reshape-bar">
        <button type="button" onClick={() => leave(onClose)}>
          Cancel
        </button>
        <span className="reshape-steps">
          <PlainButton label="Undo" disabled={work.past.length === 0 || busy} onClick={() => step(undo)}>
            <UndoIcon />
          </PlainButton>
          <PlainButton label="Redo" disabled={work.future.length === 0 || busy} onClick={() => step(redo)}>
            <RedoIcon />
          </PlainButton>
        </span>
        <button type="button" className="keep-logo" disabled={busy} onClick={() => void finish()}>
          Done
        </button>
      </header>

      {!leaving && (picked.length > 0 || start.sources.size > 0) && (
        <div className="reshape-tools glass" role="toolbar" aria-label="Shape">
          {picked.length === 0 ? (
            <div className="reshape-detail" aria-busy={busy}>
              <Segments label="Detail" options={DETAILS} value={detail} onChange={(to) => void retrace(to)} />
            </div>
          ) : (
            <>
              {knot ? (
                <>
                  <PlainButton label="Round" text="Round" pressed={isSmooth(knot)} onClick={() => changeOnly(turnKnot(only!, spot!, true))}>
                    <CurveIcon />
                  </PlainButton>
                  <PlainButton label="Corner" text="Corner" pressed={!isSmooth(knot)} onClick={() => changeOnly(turnKnot(only!, spot!, false))}>
                    <CornerIcon />
                  </PlainButton>
                </>
              ) : (
                <>
                  <PlainButton label="Color" text="Color" onClick={(event) => setColoring(event.currentTarget.getBoundingClientRect())}>
                    <span className="reshape-color" style={{ background: color }} />
                  </PlainButton>
                  <PlainButton label="Copy" text="Copy" onClick={copy}>
                    <CopyIcon />
                  </PlainButton>
                  <PlainButton
                    label="To the front"
                    text="Front"
                    onClick={() => change((all) => [...all.filter(({ id }) => !chosen.has(id)), ...all.filter(({ id }) => chosen.has(id))])}
                  >
                    <FrontIcon />
                  </PlainButton>
                </>
              )}
              <PlainButton label={knot ? 'Delete point' : 'Delete'} text="Delete" className="danger" onClick={remove}>
                <DeleteIcon />
              </PlainButton>
            </>
          )}
        </div>
      )}
      {!leaving && work.past.length === 0 && (
        <p className="hint reshape-hint">{busy ? 'One moment…' : 'Tap a shape, then pull its points.'}</p>
      )}
      {coloring && picked.length > 0 && (
        <ColorPicker
          title="Color"
          anchor={coloring}
          color={color}
          presets={palette.presets}
          recent={palette.recent}
          onPick={paint}
          onPresets={props.onPresets}
          onClose={() => setColoring(null)}
        />
      )}
    </div>
  )
}

/** Only drawn again when this shape changed. A photo can have more than a thousand. */
const Drawn = memo(function Drawn({ shape }: { shape: Shape }) {
  const { id, lines, fill, stroke, width, seam, evenodd, opacity } = shape
  const paint = fill === null ? 'none' : typeof fill === 'string' ? fill : `url(#slope-${id})`
  return (
    <>
      {fill && typeof fill === 'object' && (
        <linearGradient id={`slope-${id}`} gradientUnits="userSpaceOnUse" x1={fill.from[0]} y1={fill.from[1]} x2={fill.to[0]} y2={fill.to[1]}>
          {fill.stops.map(({ at, color }, i) => (
            <stop key={i} offset={at} stopColor={color} />
          ))}
        </linearGradient>
      )}
      <path
        data-shape={id}
        d={writePath(lines)}
        fill={paint}
        stroke={stroke ?? (seam ? paint : undefined)}
        strokeWidth={stroke ? width : seam}
        fillRule={evenodd ? 'evenodd' : undefined}
        opacity={opacity}
      />
    </>
  )
})

const middle = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
const center = ({ left, top, width, height }: Box): Point => [left + width / 2, top + height / 2]
const limit = (zoom: number) => Math.max(0.1, Math.min(MOST_ZOOM, zoom))

/** As large as it goes, in the middle of the room between the bar and the tools. */
function fit({ left, top, width, height }: Box): View {
  const [wide, tall] = [innerWidth - 2 * ROOM.side, innerHeight - ROOM.top - ROOM.bottom]
  const zoom = Math.min(MOST_ZOOM / 4, wide / Math.max(width, 1), tall / Math.max(height, 1))
  return { zoom, x: ROOM.side + (wide - width * zoom) / 2 - left * zoom, y: ROOM.top + (tall - height * zoom) / 2 - top * zoom }
}

/** The box around what you chose, and where its two buttons are. They stay on the screen. */
function buttonsOn({ left, top, width, height }: Box, toScreen: (point: Point) => Point) {
  const [x, y] = toScreen([left, top])
  const [endX, endY] = toScreen([left + width, top + height])
  const at: Point = [x - HANDLE / 2, y - HANDLE / 2]
  const [wide, tall] = [endX - x + HANDLE, endY - y + HANDLE]
  const keep = ([px, py]: Point): Point => [Math.max(16, Math.min(innerWidth - 16, px)), Math.max(86, Math.min(innerHeight - 100, py))]
  return { at, wide, tall, size: keep([at[0] + wide, at[1] + tall]), turn: keep([at[0] + wide / 2, at[1] - 26]) }
}

/** What pulling the corner or the round arrow does to a point, and how much wider lines get. */
function resized({ kind, box }: { kind: 'size' | 'turn'; box: Box }, from: Point, at: Point, straight: boolean): [(point: Point) => Point, number] {
  if (kind === 'turn') {
    const [cx, cy] = center(box)
    let angle = Math.atan2(at[1] - cy, at[0] - cx) - Math.atan2(from[1] - cy, from[0] - cx)
    if (straight) angle = Math.round(angle / (Math.PI / 12)) * (Math.PI / 12)
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    return [([x, y]) => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos], 1]
  }
  const { left, top, width, height } = box
  const long = width ** 2 + height ** 2 || 1
  const by = Math.max(0.05, 1 + ((at[0] - from[0]) * width + (at[1] - from[1]) * height) / long)
  return [([x, y]) => [left + (x - left) * by, top + (y - top) * by], by]
}

/** Inside of something you only drew the outline of. */
const ringAround = (shapes: Shape[], at: Point) =>
  shapes.findLast(({ fill, lines }) => fill === null && lines.some((line) => line.closed && isInside(at, flatten(line))))?.id ?? null

/** The shape under a spot on the screen, or one right next to it. */
function shapeAt([x, y]: Point, target: Element, reach: number): number | null {
  const idOf = (element: Element | null) => (element instanceof SVGElement ? element.dataset.shape : undefined)
  let found = idOf(target)
  for (let i = 0; i < 8 && !found; i++) {
    const angle = (i / 8) * 2 * Math.PI
    found = idOf(document.elementFromPoint(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach))
  }
  return found ? Number(found) : null
}
