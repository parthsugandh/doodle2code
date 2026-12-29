import { useState } from 'react'
import { ColorPicker } from '../draw/ColorPicker'
import { Segments } from '../draw/Popover'
import type { Settings } from './settings'
import { withWrap, wrapWords } from './solids'
import { Swatches } from './Swatches'
import { kindOf, wordsStyle, type Thing } from './things'
import { FontPicker } from './WordsCard'
import { WAYS, type Way } from './wrapping'

type Props = {
  thing: Thing
  settings: Settings
  onSettings: (part: Partial<Settings>) => void
  onChange: (thing: Thing, gesture?: string) => void
}

/** How words lie on a solid: flat on its front, or bending with its surface. */
export function WrapPicker({ thing, settings, onSettings, onChange }: Props) {
  const [picking, setPicking] = useState<DOMRect | null>(null)
  const wrap = thing.solid?.wrap
  const [before, setBefore] = useState(wrap) // so that None and back loses nothing
  const ways = { flat: kindOf(thing) === 'button' ? 'Flat' : 'None', ...WAYS }
  const usual = wordsStyle(thing).color
  const color = wrap?.color ?? usual
  const row = [...new Set([usual, '#ffffff', '#14161c', ...settings.colors])].slice(0, 6)
  const slider = (name: 'size' | 'high', label: string, [min, max, usual]: number[]) => (
    <label className="field">
      {label}
      <input
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={wrap?.[name] ?? usual}
        onChange={(event) => onChange(withWrap(thing, { [name]: Number(event.target.value) }), `${name} ${thing.id}`)}
      />
    </label>
  )
  const paint = (next: string) => onChange(withWrap(thing, { color: next }), `ink ${thing.id}`)
  return (
    <>
      <p className="note">Wrap the words around it</p>
      <Segments
        label="Wrap the words"
        options={ways}
        value={wrap?.way ?? 'flat'}
        onChange={(way: Way | 'flat') => {
          if (wrap) setBefore(wrap)
          onChange(way === 'flat' ? wrapWords(thing, null) : withWrap(wrapWords(thing, way), { ...(wrap ?? before), way }))
        }}
      />
      {wrap && (
        <>
          <div className="two-fields">
            {slider('size', 'Size', [0.3, 2.2, 1])}
            {wrap.way !== 'all' && slider('high', 'Up and down', [-1, 1, 0])}
          </div>
          <FontPicker words={{ font: 'heading', face: wrap.face ?? 'hanken' }} onPick={(face) => onChange(withWrap(thing, { face }))} />
          <Swatches
            label="Color of the words"
            colors={row.includes(color) ? row : [color, ...row.slice(0, 5)]}
            value={color}
            onPick={paint}
            more={picking !== null}
            onMore={(at) => setPicking(picking ? null : at)}
          />
        </>
      )}
      {picking && wrap && (
        <ColorPicker
          title="Color of the words"
          anchor={picking}
          color={color}
          presets={settings.presets}
          recent={settings.recent}
          onPick={paint}
          onPresets={(presets) => onSettings({ presets })}
          onClose={() => setPicking(null)}
        />
      )}
    </>
  )
}
