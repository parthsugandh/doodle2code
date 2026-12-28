import { useCallback, useState, type MouseEvent, type ReactNode } from 'react'
import { PageFrame } from '../page/PageFrame'
import { ColorPicker } from './ColorPicker'
import type { DrawnStroke } from './drawing'
import { DrawLayer, type Tool } from './DrawLayer'
import './DrawScreen.css'
import { record, redo, undo, type History } from './history'
import { BackIcon, EraserIcon, MoreIcon, PaperIcon, PenIcon, RedoIcon, UndoIcon } from './icons'
import { PaperMenu } from './PaperMenu'
import { PenMenu } from './PenMenu'
import { Popover } from './Popover'
import {
  ERASER_SIZES,
  formatMm,
  MM,
  PAGE_HEIGHT,
  replaceAt,
  strokeStyleOf,
  THICKEST,
  THINNEST,
  useSettings,
} from './settings'

const MAX_COLORS = 12
const MAX_RECENT = 20

type Menu = { name: 'pen' | 'eraser' | 'size' | 'color' | 'paper' | 'more'; x: number }

type Props = {
  drawing: History<DrawnStroke>
  setDrawing: (update: (drawing: History<DrawnStroke>) => History<DrawnStroke>) => void
  onBack: () => void
}

export function DrawScreen({ drawing, setDrawing, onBack }: Props) {
  const [settings, change] = useSettings()
  const [menu, setMenu] = useState<Menu | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  const { tool, sizes, size, colors, color, recent, paper } = settings
  const style = strokeStyleOf(settings)
  const current: Tool =
    tool === 'pen'
      ? { kind: 'pen', style }
      : {
          kind: 'eraser',
          radius: (ERASER_SIZES[settings.eraser] * MM) / 2,
          wholeStrokes: settings.wholeStrokes,
        }

  /** Opens a menu under the tapped button, or closes it if it was already open. */
  function toggleMenu(name: Menu['name'], event: MouseEvent<HTMLButtonElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    setMenu(menu?.name === name ? null : { name, x: box.left + box.width / 2 })
  }

  /** The first tap chooses something. Tapping what is already chosen opens its menu. */
  function chooseOrOpen(
    event: MouseEvent<HTMLButtonElement>,
    isChosen: boolean,
    name: Menu['name'],
    choose: () => void,
  ) {
    if (isChosen) return toggleMenu(name, event)
    closeMenu()
    choose()
  }

  function changeStrokes(update: (strokes: DrawnStroke[]) => DrawnStroke[]) {
    setDrawing((all) => record(all, update(all.present)))
    if (tool === 'pen' && recent[0] !== style.color) {
      const others = recent.filter((c) => c !== style.color)
      change({ recent: [style.color, ...others].slice(0, MAX_RECENT) })
    }
  }

  return (
    <div className="draw-screen">
      <header className="title-bar">
        <BarButton label="Back to page" onClick={onBack}>
          <BackIcon />
        </BarButton>
        <h1>Untitled Drawing</h1>
        <BarButton
          label="Undo"
          disabled={drawing.past.length === 0}
          onClick={() => setDrawing(undo)}
        >
          <UndoIcon />
        </BarButton>
        <BarButton
          label="Redo"
          disabled={drawing.future.length === 0}
          onClick={() => setDrawing(redo)}
        >
          <RedoIcon />
        </BarButton>
        <BarButton label="Paper" onClick={(event) => toggleMenu('paper', event)}>
          <PaperIcon />
        </BarButton>
        <BarButton label="More" onClick={(event) => toggleMenu('more', event)}>
          <MoreIcon />
        </BarButton>
      </header>

      <div className="tool-bar" role="toolbar" aria-label="Drawing tools">
        <BarButton
          label="Pen"
          pressed={tool === 'pen'}
          onClick={(event) =>
            chooseOrOpen(event, tool === 'pen', 'pen', () => change({ tool: 'pen' }))
          }
        >
          <PenIcon color={tool === 'pen' ? style.color : undefined} />
        </BarButton>
        <BarButton
          label="Eraser"
          pressed={tool === 'eraser'}
          onClick={(event) =>
            chooseOrOpen(event, tool === 'eraser', 'eraser', () => change({ tool: 'eraser' }))
          }
        >
          <EraserIcon />
        </BarButton>
        <span className="divider" />

        {tool === 'eraser' &&
          ERASER_SIZES.map((mm, i) => (
            <BarButton
              key={mm}
              label={`Eraser ${mm} mm`}
              pressed={i === settings.eraser}
              onClick={() => change({ eraser: i })}
            >
              <span className="eraser-size" style={{ width: 14 + i * 9, height: 14 + i * 9 }} />
            </BarButton>
          ))}

        {tool === 'pen' && (
          <>
            {sizes.map((mm, i) => (
              <BarButton
                key={i}
                label={`Thickness ${formatMm(mm)}`}
                pressed={i === size}
                onClick={(event) => chooseOrOpen(event, i === size, 'size', () => change({ size: i }))}
              >
                <span className="size-line" style={{ height: 1 + mm * 4 }} />
              </BarButton>
            ))}
            <span className="divider" />
            <div className="colors">
              {colors.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  className="color"
                  aria-label={`Color ${c}`}
                  aria-pressed={i === color}
                  onClick={(event) =>
                    chooseOrOpen(event, i === color, 'color', () => change({ color: i }))
                  }
                >
                  <span className="dot" style={{ background: c }} />
                </button>
              ))}
              {colors.length < MAX_COLORS && (
                <button
                  type="button"
                  className="color"
                  aria-label="Save another color"
                  onClick={(event) => {
                    // Starts as a copy of the current colour; the menu then changes it.
                    change({ colors: [...colors, style.color], color: colors.length })
                    toggleMenu('color', event)
                  }}
                >
                  <span className="dot dot-add">+</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <main className="desk">
        <div className="desk-page">
          <PageFrame>
            <div
              className={`page paper paper-${paper.color} paper-${paper.pattern}`}
              style={{ height: PAGE_HEIGHT }}
            />
            <DrawLayer strokes={drawing.present} tool={current} onChange={changeStrokes} />
          </PageFrame>
        </div>
      </main>

      {menu?.name === 'pen' && (
        <PenMenu x={menu.x} settings={settings} change={change} onClose={closeMenu} />
      )}
      {menu?.name === 'eraser' && (
        <Popover title="Eraser" x={menu.x} width={280} onClose={closeMenu}>
          <label className="menu-row">
            Erase entire stroke
            <input
              type="checkbox"
              className="toggle"
              checked={settings.wholeStrokes}
              onChange={(event) => change({ wholeStrokes: event.target.checked })}
            />
          </label>
        </Popover>
      )}
      {menu?.name === 'size' && (
        <Popover title="Pen thickness" x={menu.x} width={280} onClose={closeMenu}>
          <label className="thickness">
            <output>{formatMm(sizes[size])}</output>
            <input
              type="range"
              aria-label="Pen thickness"
              min={THINNEST}
              max={THICKEST}
              step={0.05}
              value={sizes[size]}
              onChange={(event) =>
                change({ sizes: replaceAt(sizes, size, Number(event.target.value)) })
              }
            />
          </label>
        </Popover>
      )}
      {menu?.name === 'color' && (
        <ColorPicker
          x={menu.x}
          color={style.color}
          presets={settings.presets}
          recent={recent}
          canRemove={colors.length > 1}
          onPick={(picked) => change({ colors: replaceAt(colors, color, picked) })}
          onPresets={(presets) => change({ presets })}
          onRemove={() => {
            change({ colors: colors.filter((_, i) => i !== color), color: Math.max(0, color - 1) })
            closeMenu()
          }}
          onClose={closeMenu}
        />
      )}
      {menu?.name === 'paper' && (
        <PaperMenu
          x={menu.x}
          paper={paper}
          onPick={(picked) => change({ paper: picked })}
          onClose={closeMenu}
        />
      )}
      {menu?.name === 'more' && (
        <Popover title="More" x={menu.x} width={240} onClose={closeMenu}>
          <button
            type="button"
            className="menu-row danger"
            disabled={drawing.present.length === 0}
            onClick={() => {
              setDrawing((all) => record(all, [])) // Undo brings it all back
              closeMenu()
            }}
          >
            Clear Page
          </button>
        </Popover>
      )}
    </div>
  )
}

function BarButton(props: {
  label: string
  pressed?: boolean
  disabled?: boolean
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="tool"
      aria-label={props.label}
      aria-pressed={props.pressed}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  )
}
