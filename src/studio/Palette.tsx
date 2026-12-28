import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { cornerFor, edgeFor, isCorner, isUpright, restingPlace, sizeAt, spotAt, type Spot } from './dock'
import {
  AddIcon,
  AddTool,
  CircleIcon,
  EraserTool,
  PencilIcon,
  PencilTool,
  PictureIcon,
  RedoIcon,
  ShapesIcon,
  ShrinkIcon,
  UndoIcon,
  WordsIcon,
} from './icons'
import { InkSlider } from './InkSlider'
import { SHAPES, type ShapeName } from '../mosaic/shapes'
import { isNarrow } from './hands'
import { SIZES, type Settings, type Tool } from './settings'

type Props = {
  draws: boolean // without a Pencil, there are things to add instead of tools to draw with
  tool: Tool
  settings: Settings
  canUndo: boolean
  canRedo: boolean
  tucked: boolean // shrunk out of the way while you draw
  circling: boolean // the Pencil circles things to link them
  onTool: (tool: Tool) => void
  onCircling: (on: boolean) => void
  onChange: (part: Partial<Settings>) => void
  onDraws: (draws: boolean) => void // drawing tools, or the ones to tap
  onAdd: (anchor: DOMRect) => void // everything you do not draw
  onWords: () => void
  onPicture: () => void
  onShapes: (anchor: DOMRect) => void
  onUndo: () => void
  onRedo: () => void
  onMoreColors: (anchor: DOMRect) => void
}

const SLOP = 6
const DABS: ShapeName[] = ['circle', 'arch', 'square', 'leaf', 'quarter'] // the shape of each color
const STEADY = 24 // move this far before the shape may change again, so it never flickers
const CATCH_UP = 80 // ms; how gently the tools glide under your finger when picked up

type Drag = {
  pointerId: number
  x: number // where the finger is now
  y: number
  startX: number
  startY: number
  gapX: number // from the finger to the middle of the tools, when picked up
  gapY: number
  pickedUp: number
  turnedX: number // where the shape last changed
  turnedY: number
  to: Spot | null // null until it has really moved
  frame: number
}

/**
 * The floating tools. Pick them up and they melt into a small pill under your finger,
 * which shows how they will land: lying down, upright, or as a circle in a corner.
 */
export function Palette(props: Props) {
  const { draws, tool, settings, tucked, circling, onTool, onCircling, onChange, onMoreColors } = props
  const { spot, color, colors } = settings
  const mover = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const dragged = useRef(false)
  const [carriedTo, setCarriedTo] = useState<Spot | null>(null)
  const screen = useScreen()

  const shown = carriedTo ?? (tucked ? cornerFor(spot) : spot)
  const small = isCorner(shown)
  const closed = small || carriedTo !== null
  const [restX, restY] = restingPlace(shown, screen)
  // Start in place, instead of gliding in from the corner of the screen.
  const [opening] = useState({ transform: `translate3d(${restX}px, ${restY}px, 0)` })

  // At rest, CSS glides the tools to their place. While you carry them, `follow` below
  // moves them instead, without React and without CSS, so nothing sits between them and
  // your finger.
  useLayoutEffect(() => {
    if (carriedTo === null) place(restX, restY)
  }, [carriedTo, restX, restY])

  useEffect(() => () => cancelAnimationFrame(drag.current?.frame ?? 0), [])

  function place(x: number, y: number) {
    if (mover.current) mover.current.style.transform = `translate3d(${x}px, ${y}px, 0)`
  }

  /** Runs once per screen refresh while you carry the tools. */
  function follow(now: number) {
    const d = drag.current
    if (!d) return
    // You pick the tools up anywhere along the bar. That gap to the middle melts away
    // smoothly; what is left is exactly where your finger is.
    const left = Math.exp(-(now - d.pickedUp) / CATCH_UP)
    place(d.x + d.gapX * left, d.y + d.gapY * left)
    d.frame = requestAnimationFrame(follow)
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    const { clientX: x, clientY: y, pointerId } = event
    if (drag.current && drag.current.pointerId !== pointerId) return // a second finger
    dragged.current = false
    drag.current = {
      pointerId,
      ...{ x, y, startX: x, startY: y, turnedX: x, turnedY: y },
      ...{ gapX: 0, gapY: 0, pickedUp: 0, to: null, frame: 0 },
    }
    // You can pick the tools up anywhere, even by a button. Until you move it is still a
    // tap, so the button holds on to the touch; otherwise it would never be pressed.
    const control = !small && (event.target as Element).closest('button, [role=slider]')
    const holder = control || event.currentTarget
    holder.setPointerCapture(pointerId)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointerId !== event.pointerId || !event.buttons) return
    d.x = event.clientX
    d.y = event.clientY
    const to = spotAt(d.x, d.y, screen.width, screen.height)

    if (d.to === null) {
      if (Math.hypot(d.x - d.startX, d.y - d.startY) <= SLOP) return
      // From here on, every move is ours, even when a quick flick leaves the tools behind.
      event.currentTarget.setPointerCapture(event.pointerId)
      dragged.current = true
      // Start from where the tools are right now, even if they were still gliding.
      const box = event.currentTarget.getBoundingClientRect()
      d.gapX = box.left + box.width / 2 - d.x
      d.gapY = box.top + box.height / 2 - d.y
      d.pickedUp = performance.now()
      if (mover.current) mover.current.style.transition = 'none'
      follow(d.pickedUp)
    } else if (to === d.to || Math.hypot(d.x - d.turnedX, d.y - d.turnedY) < STEADY) {
      return
    }
    // Only a new shape needs React. That happens a few times per drag, not on every move.
    Object.assign(d, { to, turnedX: d.x, turnedY: d.y })
    setCarriedTo(to)
  }

  function up(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointerId !== event.pointerId) return
    cancelAnimationFrame(d.frame)
    drag.current = null
    if (mover.current) mover.current.style.transition = ''
    if (d.to) onChange({ spot: d.to })
    else if (small && event.type === 'pointerup') onChange({ spot: edgeFor(spot) })
    setCarriedTo(null)
  }

  const [min, max] = SIZES[tool]
  const size = tool === 'pencil' ? settings.size : settings.eraser

  return (
    <div ref={mover} className="mover" style={opening}>
      <div
        className={`palette glass at-${shown}${closed ? ' closed' : ''}${carriedTo ? ' carried' : ''}`}
        style={sizeAt(shown, screen, carriedTo !== null, !draws)}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClickCapture={(event) => {
          // Letting go after a drag must not also press the button you held it by.
          if (dragged.current && event.detail > 0) event.stopPropagation()
        }}
      >
        <button
          type="button"
          className="palette-held"
          aria-label="Open the tools"
          inert={!closed}
          // Taps are handled above, with the dragging. This is for a keyboard or VoiceOver.
          onClick={(event) => event.detail === 0 && onChange({ spot: edgeFor(spot) })}
        >
          {draws ? (
            <>
              <span className="held-ink" style={{ background: tool === 'pencil' ? color : '#fff' }} />
              {tool === 'pencil' ? <PencilTool color={color} /> : <EraserTool />}
            </>
          ) : (
            <AddTool />
          )}
        </button>

        <div
          className={`palette-tools${isUpright(carriedTo ?? spot) ? ' upright' : ''}${draws ? '' : ' few'}`}
          role="toolbar"
          aria-label="Tools"
          inert={closed}
        >
          <span className="grabber" />
          <div className="pair">
            <PlainButton label="Undo" disabled={!props.canUndo} onClick={props.onUndo}>
              <UndoIcon />
            </PlainButton>
            <PlainButton label="Redo" disabled={!props.canRedo} onClick={props.onRedo}>
              <RedoIcon />
            </PlainButton>
          </div>

          {!draws && (
            <div className="add-tools">
              <button type="button" onClick={props.onWords}>
                <WordsIcon />
                Words
              </button>
              <button type="button" onClick={props.onPicture}>
                <PictureIcon />
                Picture
              </button>
              <button type="button" onClick={(event) => props.onShapes(event.currentTarget.getBoundingClientRect())}>
                <ShapesIcon />
                Shapes
              </button>
            </div>
          )}
          {draws && (
            <>
              <div className="stand">
                <button
                  type="button"
                  aria-label="Pencil"
                  aria-pressed={tool === 'pencil' && !circling}
                  onClick={() => onTool('pencil')}
                >
                  <PencilTool color={color} />
                </button>
                <button
                  type="button"
                  aria-label="Eraser"
                  aria-pressed={tool === 'eraser' && !circling}
                  onClick={() => onTool('eraser')}
                >
                  <EraserTool />
                </button>
              </div>
              <div className="pair">
                <PlainButton
                  label="Circle to link"
                  text="Link"
                  className="circle-tool"
                  pressed={circling}
                  onClick={() => onCircling(!circling)}
                >
                  <CircleIcon />
                </PlainButton>
                <PlainButton
                  label="Add something ready-made"
                  text="Add"
                  onClick={(event) => props.onAdd(event.currentTarget.getBoundingClientRect())}
                >
                  <AddIcon />
                </PlainButton>
              </div>

              <InkSlider
                key={tool}
                label={tool === 'pencil' ? 'Line thickness' : 'Eraser size'}
                min={min}
                max={max}
                value={size}
                color={tool === 'pencil' ? color : null}
                upright={isUpright(carriedTo ?? spot)}
                onSlide={() => (drag.current = null)}
                onChange={(value) => onChange(tool === 'pencil' ? { size: value } : { eraser: value })}
              />

              <div className="swatches">
                {colors.map((swatch, i) => (
                  <button
                    key={swatch}
                    type="button"
                    className="swatch"
                    aria-label={`Color ${swatch}`}
                    aria-pressed={tool === 'pencil' && swatch === color}
                    style={{ color: swatch }}
                    onClick={() => {
                      onTool('pencil')
                      onChange({ color: swatch })
                    }}
                  >
                    <Dab shape={DABS[i % DABS.length]} />
                  </button>
                ))}
                <button
                  type="button"
                  className="swatch more"
                  aria-label="More colors"
                  aria-pressed={tool === 'pencil' && !colors.includes(color)}
                  style={{ color }}
                  onClick={(event) => {
                    onTool('pencil')
                    onMoreColors(event.currentTarget.getBoundingClientRect())
                  }}
                >
                  <span className="rainbow" />
                </button>
              </div>
            </>
          )}

          {/* On a phone there is no room, and no Pencil. */}
          {!isNarrow() && (
            <PlainButton
              label={draws ? 'Simple tools' : 'Drawing tools'}
              text={draws ? 'Simple' : 'Draw'}
              onClick={() => props.onDraws(!draws)}
            >
              {draws ? <ShapesIcon /> : <PencilIcon />}
            </PlainButton>
          )}
          <PlainButton label="Shrink the tools" onClick={() => onChange({ spot: cornerFor(spot) })}>
            <ShrinkIcon />
          </PlainButton>
        </div>
      </div>
    </div>
  )
}

/** A color, as one of the shapes from the mosaic. Its ring shows when you chose it. */
function Dab({ shape }: { shape: ShapeName }) {
  return (
    <svg className="dab" viewBox="0 0 100 100" aria-hidden="true">
      <path className="dab-ring" d={SHAPES[shape]} />
      <path className="dab-gap" d={SHAPES[shape]} />
      <path className="dab-color" d={SHAPES[shape]} />
    </svg>
  )
}

/** The size of the window, kept up to date when the iPad turns. */
function useScreen() {
  const [screen, setScreen] = useState({ width: innerWidth, height: innerHeight })
  useEffect(() => {
    const measure = () => setScreen({ width: innerWidth, height: innerHeight })
    addEventListener('resize', measure)
    return () => removeEventListener('resize', measure)
  }, [])
  return screen
}

export function PlainButton(props: {
  label: string
  text?: string // shown under the icon; the label has to begin with it
  disabled?: boolean
  pressed?: boolean
  className?: string
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      className={`plain ${props.text ? 'named ' : ''}${props.className ?? ''}`}
      aria-label={props.label}
      aria-pressed={props.pressed}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
      {props.text && <span className="plain-name">{props.text}</span>}
    </button>
  )
}
