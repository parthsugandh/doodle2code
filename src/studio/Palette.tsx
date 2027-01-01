import type { MouseEvent } from 'react'
import { cornerFor, edgeFor, isCorner, isUpright, restingPlace, sizeAt, spotAt, type Spot } from './dock'
import {
  AddIcon,
  AddTool,
  CircleIcon,
  EraserTool,
  FingerIcon,
  LogoIcon,
  MouseIcon,
  PencilIcon,
  PencilTool,
  PictureIcon,
  RedoIcon,
  ReshapeTool,
  ShapesIcon,
  ShrinkIcon,
  UndoIcon,
  WordsIcon,
} from './icons'
import { InkSlider } from './InkSlider'
import { SHAPES, type ShapeName } from '../mosaic/shapes'
import { hasMouse, isNarrow } from './hands'
import { SIZES, type Settings, type Tool } from './settings'
import { useCarry } from './useCarry'
import { useScreen } from './useScreen'

type Props = {
  draws: boolean // without a Pencil, there are things to add instead of tools to draw with
  byHand: boolean // a mouse or a finger draws too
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
  onByHand: (on: boolean) => void
  onAdd: (anchor: DOMRect) => void // everything you do not draw
  onWords: () => void
  onPicture: () => void
  onShapes: (anchor: DOMRect) => void
  onLogo?: (anchor: DOMRect) => void // not while you make one; then there is nothing to link either
  onUndo: () => void
  onRedo: () => void
  onMoreColors: (anchor: DOMRect) => void
}

const DABS: ShapeName[] = ['circle', 'arch', 'square', 'leaf', 'quarter'] // the shape of each color

/**
 * The floating tools. Pick them up and they melt into a small pill under your finger,
 * which shows how they will land: lying down, upright, or as a circle in a corner.
 */
export function Palette(props: Props) {
  const { draws, byHand, tool, settings, tucked, circling, onTool, onCircling, onChange, onMoreColors } = props
  const { spot, color, colors } = settings
  const screen = useScreen()
  const resting = tucked ? cornerFor(spot) : spot
  const { mover, opening, carriedTo, letGo, events } = useCarry<Spot>({
    restAt: (carried) => {
      const at = carried ?? resting
      return restingPlace(at, screen, sizeAt(at, screen, carried !== null, !draws).height)
    },
    spotAt: (x, y) => spotAt(x, y, screen.width, screen.height),
    onLand: (to) => onChange({ spot: to }),
    onTap: () => isCorner(resting) && onChange({ spot: edgeFor(spot) }),
    whole: isCorner(resting),
  })
  const shown = carriedTo ?? resting
  const closed = isCorner(shown) || carriedTo !== null

  const erases = tool === 'eraser'
  const [min, max] = SIZES[erases ? 'eraser' : 'pencil']
  const size = erases ? settings.eraser : settings.size

  return (
    <div ref={mover} className="mover" style={opening}>
      <div
        className={`palette glass at-${shown}${closed ? ' closed' : ''}${carriedTo ? ' carried' : ''}`}
        style={sizeAt(shown, screen, carriedTo !== null, !draws)}
        {...events}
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
              {tool === 'pencil' ? <PencilTool color={color} /> : erases ? <EraserTool /> : <ReshapeTool />}
            </>
          ) : (
            <AddTool />
          )}
        </button>

        <div
          className={`palette-tools${isUpright(carriedTo ?? spot) ? ' upright' : ''}${draws ? '' : ' few'}${draws && isNarrow() ? ' two-rows' : ''}`}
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
              {props.onLogo && (
                <button type="button" onClick={(event) => props.onLogo!(event.currentTarget.getBoundingClientRect())}>
                  <LogoIcon />
                  Logo
                </button>
              )}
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
                {!isNarrow() && (
                  <button
                    type="button"
                    aria-label="Reshape"
                    aria-pressed={tool === 'reshape' && !circling}
                    onClick={() => onTool('reshape')}
                  >
                    <ReshapeTool />
                  </button>
                )}
              </div>
              {/* On a phone these are with the simple tools, where there is room for them. */}
              {!isNarrow() && <div className="pair">
                {props.onLogo && (
                  <PlainButton
                    label="Circle to link"
                    text="Link"
                    className="circle-tool"
                    pressed={circling}
                    onClick={() => onCircling(!circling)}
                  >
                    <CircleIcon />
                  </PlainButton>
                )}
                <PlainButton
                  label="Add something ready-made"
                  text="Add"
                  onClick={(event) => props.onAdd(event.currentTarget.getBoundingClientRect())}
                >
                  <AddIcon />
                </PlainButton>
                {props.onLogo && (
                  <PlainButton label="Logo" text="Logo" className="logo-tool" onClick={(event) => props.onLogo!(event.currentTarget.getBoundingClientRect())}>
                    <LogoIcon />
                  </PlainButton>
                )}
              </div>}

              <InkSlider
                key={erases ? 'eraser' : 'pencil'}
                label={erases ? 'Eraser size' : 'Line thickness'}
                min={min}
                max={max}
                value={size}
                color={erases ? null : color}
                upright={isUpright(carriedTo ?? spot)}
                onSlide={letGo}
                onChange={(value) => {
                  if (!erases) onTool('pencil') // this one has no thickness of its own
                  onChange(erases ? { eraser: value } : { size: value })
                }}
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

          {draws && (
            <PlainButton
              label={hasMouse() ? 'Mouse draws' : 'Finger draws'}
              text={hasMouse() ? 'Mouse' : 'Finger'}
              className="hand-tool"
              pressed={byHand}
              onClick={() => props.onByHand(!byHand)}
            >
              {hasMouse() ? <MouseIcon /> : <FingerIcon />}
            </PlainButton>
          )}
          <PlainButton
            label={draws ? 'Simple tools' : 'Drawing tools'}
            text={draws ? 'Simple' : 'Draw'}
            className="switch-tools"
            onClick={() => props.onDraws(!draws)}
          >
            {draws ? <ShapesIcon /> : <PencilIcon />}
          </PlainButton>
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
