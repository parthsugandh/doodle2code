import { useState } from 'react'
import { ColorPicker } from '../draw/ColorPicker'
import { Segments } from '../draw/Popover'
import type { Settings } from './settings'
import { SolidPicture } from './SolidPicture'
import { withTopping } from './solids'
import { ThingLook } from './ThingLook'
import { faceOf, kindOf, placeOf, type Thing } from './things'
import { BITS, colorsOf, ICINGS, isFrontal, MIXES, MOST_COLORS, type Bit, type Topping } from './toppings'

type Props = {
  thing: Thing
  things: Thing[] // everything on this slide, because a drawing of your own can lie on it too
  settings: Settings
  onSettings: (part: Partial<Settings>) => void
  onChange: (thing: Thing, gesture?: string) => void
}

const MOST_DRAWINGS = 10

/** What lies on a solid: sprinkles, stars or a drawing of your own, and icing under them. */
export function ToppingPicker({ thing, things, settings, onSettings, onChange }: Props) {
  const [picking, setPicking] = useState<{ which: number | 'icing'; at: DOMRect } | null>(null)
  const topping: Topping = thing.solid?.topping ?? {}
  const { bit, icing } = topping
  const [before, setBefore] = useState(topping) // so that None and back loses nothing
  const [asking, setAsking] = useState(false) // for a drawing, when there is none yet

  const drawings = things.filter((t) => t.id !== thing.id && !t.content && kindOf(t) !== 'box').slice(0, MOST_DRAWINGS)
  const asDrawing = (from: Thing): Partial<Topping> => ({
    bit: 'own',
    drawing: from.strokes,
    colors: [faceOf(from) ?? from.strokes[0].color],
  })
  /** The colors of one thing do not have to suit another. */
  const withBit = (next: Bit | undefined): Partial<Topping> => {
    if (!next) return { bit: undefined }
    const known = bit ? topping : { ...before, icing }
    const side = known.bit ? known.side : icing ? ('top' as const) : undefined
    if (next === 'own') return { ...known, side, ...(known.drawing ? { bit: next } : drawings[0] ? asDrawing(drawings[0]) : { bit: next }) }
    return { ...known, side, bit: next, colors: known.bit === next ? known.colors : undefined }
  }
  const change = (part: Partial<Topping>, gesture?: string) => onChange(withTopping(thing, part), gesture && `${gesture} ${thing.id}`)

  const slider = (name: 'amount' | 'size', label: string, min: number, max: number) => (
    <label className="field">
      {label}
      <input
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={topping[name] ?? 1}
        onChange={(event) => change({ [name]: Number(event.target.value) }, name)}
      />
    </label>
  )
  const colors = colorsOf(topping) ?? []
  const paint = (color: string) => {
    if (!picking) return
    if (picking.which === 'icing') change({ icing: color, ...(bit && !icing && { side: 'top' }) }, 'icing')
    else change({ colors: colors.map((c, i) => (i === picking.which ? color : c)) }, `color ${picking.which}`)
  }
  const icings = [...new Set([...(icing && !ICINGS.includes(icing) ? [icing] : []), ...ICINGS])].slice(0, 5)
  const isMix = (mix: string[]) => String(mix) === String(colors)

  return (
    <>
      <div className="looks solids" role="group" aria-label="Decorate it with">
        {[undefined, ...(Object.keys(BITS) as Bit[])].map((next) => (
          <button
            key={next ?? 'none'}
            type="button"
            aria-pressed={!asking && bit === next}
            onClick={() => {
              if (bit) setBefore(topping)
              const isMissing = next === 'own' && drawings.length === 0 && !withBit(next).drawing
              setAsking(isMissing)
              if (!isMissing) change(withBit(next))
            }}
          >
            <SolidPicture thing={withTopping(thing, withBit(next))} />
            {next ? BITS[next] : 'None'}
          </button>
        ))}
      </div>
      {asking && <p className="note">Draw something small on this slide, such as a leaf or your initials. Then pick it here.</p>}

      {bit === 'own' && drawings.length > 0 && (
        <div className="own-bits" role="group" aria-label="Which drawing">
          {drawings.map((from) => {
            const box = placeOf({ ...from, scale: 1 })
            const fits = Math.min(34 / box.width, 34 / box.height)
            return (
              <button key={from.id} type="button" aria-label={`Drawing ${drawings.indexOf(from) + 1}`} aria-pressed={from.strokes === topping.drawing} onClick={() => change(asDrawing(from))}>
                <span className="look-thing" style={{ width: box.width * fits, height: box.height * fits }}>
                  <ThingLook thing={{ ...from, solid: undefined, kind: 'icon', look: 'flat', scale: fits }} />
                </span>
              </button>
            )
          })}
        </div>
      )}

      {bit && !asking && (
        <>
          <div className="two-fields">
            {slider('amount', 'Amount', 0.1, 2.5)}
            {slider('size', 'Size', 0.4, 2.5)}
          </div>
          <Segments
            label="Where it lies"
            options={{ all: 'All over', top: icing ? 'On the icing' : isFrontal(thing.solid!.shape) ? 'On the front' : 'On top' }}
            value={topping.side ?? 'all'}
            onChange={(side) => change({ side: side === 'top' ? 'top' : undefined })}
          />
          <div className="chips" role="group" aria-label="Colors that go together">
            {Object.entries(MIXES).map(([name, mix]) => (
              <button key={name} type="button" className="chip" aria-label={name} title={name} aria-pressed={isMix(mix)} onClick={() => change({ colors: mix })}>
                <span style={{ background: inSlices(mix) }} />
              </button>
            ))}
          </div>
          <div className="chips own-mix" role="group" aria-label="Its colors">
            {colors.map((color, i) => (
              <button
                key={i}
                type="button"
                className="chip"
                aria-label={`Color ${i + 1}: ${color}`}
                aria-expanded={picking?.which === i}
                onClick={(event) => setPicking(picking?.which === i ? null : { which: i, at: event.currentTarget.getBoundingClientRect() })}
              >
                <span style={{ background: color }} />
              </button>
            ))}
            {colors.length < MOST_COLORS && (
              <button
                type="button"
                className="chip add-color"
                aria-label="Add a color"
                onClick={(event) => {
                  const next = [settings.color, ...settings.colors].find((c) => !colors.includes(c)) ?? settings.color
                  change({ colors: [...colors, next] })
                  setPicking({ which: colors.length, at: event.currentTarget.getBoundingClientRect() })
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 6v12M6 12h12" />
                </svg>
              </button>
            )}
          </div>
        </>
      )}

      <p className="note">Icing</p>
      <div className="chips" role="group" aria-label="Icing">
        <button type="button" className="chip" aria-label="No icing" aria-pressed={!icing} onClick={() => change({ icing: undefined })}>
          <span className="no-color" />
        </button>
        {icings.map((color) => (
          <button key={color} type="button" className="chip" aria-label={color} aria-pressed={color === icing} onClick={() => change({ icing: color, ...(bit && !icing && { side: 'top' }) })}>
            <span style={{ background: color }} />
          </button>
        ))}
        <button
          type="button"
          className="chip more"
          aria-label="More colors"
          aria-expanded={picking?.which === 'icing'}
          onClick={(event) => setPicking(picking?.which === 'icing' ? null : { which: 'icing', at: event.currentTarget.getBoundingClientRect() })}
        >
          <span className="rainbow" />
        </button>
      </div>

      {picking && (picking.which === 'icing' || colors[picking.which]) && (
        <ColorPicker
          title={picking.which === 'icing' ? 'Icing' : `Color ${picking.which + 1}`}
          anchor={picking.at}
          color={picking.which === 'icing' ? (icing ?? ICINGS[0]) : colors[picking.which]}
          presets={settings.presets}
          recent={settings.recent}
          onPick={paint}
          onPresets={(presets) => onSettings({ presets })}
          onNone={
            picking.which !== 'icing' && colors.length > 1
              ? () => {
                  change({ colors: colors.filter((_, i) => i !== picking.which) })
                  setPicking(null)
                }
              : undefined
          }
          noneText="Take this color out"
          onClose={() => setPicking(null)}
        />
      )}
    </>
  )
}

/** Its colors as the slices of a cake. */
const inSlices = (mix: string[]) =>
  `conic-gradient(${mix.map((color, i) => `${color} ${(i / mix.length) * 100}% ${((i + 1) / mix.length) * 100}%`).join(', ')})`
