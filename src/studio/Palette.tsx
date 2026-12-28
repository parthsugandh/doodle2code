import { useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { cornerFor, edgeFor, isCorner, isUpright, spotAt, type Spot } from './dock'
import { EraserTool, PencilTool, RedoIcon, ShrinkIcon, UndoIcon } from './icons'
import { SIZES, type Settings, type Tool } from './settings'

type Props = {
  tool: Tool
  settings: Settings
  canUndo: boolean
  canRedo: boolean
  tucked: boolean // shrunk out of the way while you draw
  onTool: (tool: Tool) => void
  onChange: (part: Partial<Settings>) => void
  onUndo: () => void
  onRedo: () => void
  onMoreColors: (anchor: DOMRect) => void
}

const SLOP = 6
const THICK = 76
const PILL = 148 // how long the tools are while you carry them along an edge

/**
 * The floating tools. Pick them up and they melt into a small pill under your finger,
 * which shows how they will land: lying down, upright, or as a circle in a corner.
 */
export function Palette(props: Props) {
  const { tool, settings, tucked, onTool, onChange, onMoreColors } = props
  const { spot, color, colors } = settings
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const [carried, setCarried] = useState<{ x: number; y: number; to: Spot } | null>(null)

  const shown = carried?.to ?? (tucked ? cornerFor(spot) : spot)
  const small = isCorner(shown)
  const closed = small || carried !== null

  function down(event: PointerEvent<HTMLDivElement>) {
    // Sliders and buttons keep their own touches; everything else is a handle.
    if (!small && (event.target as Element).closest('button, input')) return
    start.current = { x: event.clientX, y: event.clientY, moved: false }
    // Keep getting this finger's moves, even when a quick flick leaves the palette behind.
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!start.current) return
    const { clientX: x, clientY: y } = event
    if (Math.hypot(x - start.current.x, y - start.current.y) > SLOP) start.current.moved = true
    if (start.current.moved) setCarried({ x, y, to: spotAt(x, y, innerWidth, innerHeight) })
  }

  function up(event: PointerEvent<HTMLDivElement>) {
    if (carried) onChange({ spot: carried.to })
    else if (start.current && small && event.type === 'pointerup') onChange({ spot: edgeFor(spot) })
    start.current = null
    setCarried(null)
  }

  function carriedStyle() {
    if (!carried) return undefined
    const width = small || isUpright(shown) ? THICK : PILL
    const height = isUpright(shown) ? PILL : THICK
    return { width, height, left: carried.x - width / 2, top: carried.y - height / 2 }
  }

  const [min, max] = SIZES[tool]
  const size = tool === 'pencil' ? settings.size : settings.eraser

  return (
    <div
      className={`palette glass at-${shown}${closed ? ' closed' : ''}${carried ? ' carried' : ''}`}
      style={carriedStyle()}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <button
        type="button"
        className="palette-held"
        aria-label="Open the tools"
        inert={!closed}
        // Taps are handled above, with the dragging. This is for a keyboard or VoiceOver.
        onClick={(event) => event.detail === 0 && onChange({ spot: edgeFor(spot) })}
      >
        <span className="held-ink" style={{ background: tool === 'pencil' ? color : '#fff' }} />
        {tool === 'pencil' ? <PencilTool color={color} /> : <EraserTool />}
      </button>

      <div className={isUpright(carried?.to ?? spot) ? 'palette-tools upright' : 'palette-tools'}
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

        <div className="stand">
          <button
            type="button"
            aria-label="Pencil"
            aria-pressed={tool === 'pencil'}
            onClick={() => onTool('pencil')}
          >
            <PencilTool color={color} />
          </button>
          <button
            type="button"
            aria-label="Eraser"
            aria-pressed={tool === 'eraser'}
            onClick={() => onTool('eraser')}
          >
            <EraserTool />
          </button>
        </div>

        <span className="wedge-room">
          <input
            type="range"
            className="wedge"
            aria-label={tool === 'pencil' ? 'Line thickness' : 'Eraser size'}
            min={min}
            max={max}
            value={size}
            onChange={(event) => {
              const value = Number(event.target.value)
              onChange(tool === 'pencil' ? { size: value } : { eraser: value })
            }}
          />
        </span>

        <div className="swatches">
          {colors.map((swatch) => (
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
            />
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
          />
        </div>

        <PlainButton label="Shrink the tools" onClick={() => onChange({ spot: cornerFor(spot) })}>
          <ShrinkIcon />
        </PlainButton>
      </div>
    </div>
  )
}

export function PlainButton(props: {
  label: string
  disabled?: boolean
  pressed?: boolean
  className?: string
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      className={`plain ${props.className ?? ''}`}
      aria-label={props.label}
      aria-pressed={props.pressed}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  )
}
