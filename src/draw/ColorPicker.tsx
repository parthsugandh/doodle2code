import { useState, type ReactNode } from 'react'
import { ColorWheel } from './ColorWheel'
import { parseHex } from './color'
import { Popover, Segments } from './Popover'

const TABS = { presets: 'Presets', custom: 'Custom', history: 'History' }

type Props = {
  title: string
  anchor: DOMRect
  beside?: boolean
  color: string
  presets: string[]
  recent: string[]
  onPick: (color: string) => void
  onPresets: (presets: string[]) => void
  onNone?: () => void // for colours you can do without, such as a fill
  noneText?: string
  children?: ReactNode // above the colors
  onClose: () => void
}

export function ColorPicker(props: Props) {
  const { title, anchor, beside, color, presets, recent, onPick, onPresets, onNone, noneText = 'No fill', onClose, children } = props
  const [tab, setTab] = useState<keyof typeof TABS>('presets')
  const [editing, setEditing] = useState(false)
  const isPreset = presets.includes(color)
  const addPreset = () => !isPreset && onPresets([...presets, color])

  return (
    <Popover
      title={title}
      anchor={anchor}
      beside={beside}
      width={300}
      onClose={onClose}
      action={
        tab === 'presets' && (
          <button type="button" className="popover-action" onClick={() => setEditing(!editing)}>
            {editing ? 'Done' : 'Edit'}
          </button>
        )
      }
    >
      {children}
      {tab === 'presets' && (
        <div className="color-dots">
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              className="dot"
              style={{ background: preset }}
              aria-label={editing ? `Delete ${preset}` : preset}
              aria-pressed={preset === color}
              onClick={() =>
                editing ? onPresets(presets.filter((p) => p !== preset)) : onPick(preset)
              }
            >
              {editing && <span className="dot-delete">×</span>}
            </button>
          ))}
          <button
            type="button"
            className="dot dot-add"
            aria-label="Make a new color"
            onClick={() => setTab('custom')}
          >
            +
          </button>
        </div>
      )}

      {tab === 'custom' && (
        <>
          <ColorWheel color={color} onPick={onPick} />
          <div className="custom-row">
            <button type="button" className="add-preset" disabled={isPreset} onClick={addPreset}>
              <span className="dot" style={{ background: color }} />
              {isPreset ? 'In Presets' : 'Add to Presets'}
            </button>
            <HexField color={color} onPick={onPick} />
            {/* Opens the iPad's own picker, which has a grid of colours and an eyedropper. */}
            <input
              type="color"
              aria-label="Color grid"
              value={color}
              onChange={(event) => onPick(event.target.value)}
            />
          </div>
        </>
      )}

      {tab === 'history' &&
        (recent.length > 0 ? (
          <div className="color-dots">
            {recent.map((used) => (
              <button
                key={used}
                type="button"
                className="dot"
                style={{ background: used }}
                aria-label={used}
                aria-pressed={used === color}
                onClick={() => onPick(used)}
              />
            ))}
          </div>
        ) : (
          <p className="popover-note">Colors you draw with will show up here.</p>
        ))}

      {onNone && (
        <button type="button" className="menu-row" onClick={onNone}>
          {noneText}
        </button>
      )}
      <Segments label="Ways to choose" options={TABS} value={tab} onChange={setTab} />
    </Popover>
  )
}

function HexField({ color, onPick }: { color: string; onPick: (color: string) => void }) {
  // What is being typed is often not a colour yet, so keep it apart until it is one.
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <label className="hex">
      HEX:
      <input
        value={draft ?? color.slice(1).toUpperCase()}
        maxLength={7}
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => {
          setDraft(event.target.value)
          const typed = parseHex(event.target.value)
          if (typed && event.target.value.replace('#', '').length === 6) onPick(typed)
        }}
        onBlur={(event) => {
          const typed = parseHex(event.target.value)
          if (draft !== null && typed) onPick(typed)
          setDraft(null)
        }}
      />
    </label>
  )
}
