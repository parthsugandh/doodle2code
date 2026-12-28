import { useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { EraserTool, PencilTool, RedoIcon, ShrinkIcon, UndoIcon } from './icons'
import { SIZES, type Settings, type Spot, type Tool } from './settings'

type Props = {
  tool: Tool
  settings: Settings
  canUndo: boolean
  canRedo: boolean
  onTool: (tool: Tool) => void
  onChange: (part: Partial<Settings>) => void
  onUndo: () => void
  onRedo: () => void
  onMoreColors: (anchor: DOMRect) => void
}

const SLOP = 6
const CORNER = 0.24 // the share of the screen's width, on each side, that counts as a corner

/**
 * The floating tools. Drag them to the top or bottom, or into a corner to shrink them to
 * a circle. Tap the circle to open them again.
 */
export function Palette(props: Props) {
  const { tool, settings, onTool, onChange, onMoreColors } = props
  const { spot, color, colors } = settings
  const small = spot.includes('-')
  const half = spot.startsWith('top') ? 'top' : 'bottom'
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const [offset, setOffset] = useState<[number, number] | null>(null)

  function down(event: PointerEvent<HTMLDivElement>) {
    // Sliders and buttons keep their own touches; everything else is a handle.
    if (!small && (event.target as Element).closest('button, input')) return
    start.current = { x: event.clientX, y: event.clientY, moved: false }
    // Keep getting this finger's moves, even when a quick flick leaves the palette behind.
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!start.current) return
    const [dx, dy] = [event.clientX - start.current.x, event.clientY - start.current.y]
    if (!start.current.moved && Math.hypot(dx, dy) < SLOP) return
    start.current.moved = true
    setOffset([dx, dy])
  }

  function up(event: PointerEvent<HTMLDivElement>) {
    if (start.current?.moved) {
      // Go by the middle of the palette, not by the finger, which may hold it by one end.
      const box = event.currentTarget.getBoundingClientRect()
      const side = box.top + box.height / 2 < innerHeight / 2 ? 'top' : 'bottom'
      const across = (box.left + box.width / 2) / innerWidth
      let to: Spot = side
      if (across < CORNER) to = `${side}-left`
      if (across > 1 - CORNER) to = `${side}-right`
      onChange({ spot: to })
    } else if (start.current && small && event.type === 'pointerup') {
      onChange({ spot: half })
    }
    start.current = null
    setOffset(null)
  }

  const [min, max] = SIZES[tool]
  const size = tool === 'pencil' ? settings.size : settings.eraser

  return (
    <div
      className={`palette glass at-${spot}${small ? ' small' : ''}${offset ? ' dragging' : ''}`}
      style={offset ? { transform: `translate(${offset[0]}px, ${offset[1]}px)` } : undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <button
        type="button"
        className="palette-circle"
        aria-label="Open the tools"
        inert={!small}
        // Taps are handled above, with the dragging. This is for a keyboard or VoiceOver.
        onClick={(event) => event.detail === 0 && onChange({ spot: half })}
      >
        <span className="circle-ink" style={{ background: tool === 'pencil' ? color : '#fff' }} />
        {tool === 'pencil' ? <PencilTool color={color} /> : <EraserTool />}
      </button>

      <div className="palette-tools" role="toolbar" aria-label="Tools" inert={small}>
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

        <PlainButton label="Shrink the tools" onClick={() => onChange({ spot: `${half}-right` })}>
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
