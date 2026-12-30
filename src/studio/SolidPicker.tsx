import { useId, useState } from 'react'
import { Segments } from '../draw/Popover'
import type { Settings } from './settings'
import { canWrap, deepOf, flatten, SIDES, solidify, SOLIDS, withSolid, type ReadySolid, type SolidShape } from './solids'
import { SolidPicture } from './SolidPicture'
import type { Thing } from './things'
import { ToppingPicker } from './ToppingPicker'

const THIN = 0.04
const THICK = 1.4

type Props = { thing: Thing; onChange: (thing: Thing, gesture?: string) => void }
type CardProps = Props & { things: Thing[]; settings: Settings; onSettings: (part: Partial<Settings>) => void }

const TABS = { shape: 'Shape', topping: 'Decorate' }

/** Everything about a thing in 3D: its shape, and what lies on it. */
export function SolidCard({ things, settings, onSettings, ...props }: CardProps) {
  const { thing } = props
  const [tab, setTab] = useState<keyof typeof TABS>(thing.solid?.topping ? 'topping' : 'shape')
  // Lines on their own have no surface for anything to lie on.
  const hasTop = canWrap(thing)
  return (
    <>
      {hasTop && <Segments label="3D" options={TABS} value={tab} onChange={setTab} />}
      {hasTop && tab === 'topping' ? (
        <ToppingPicker {...props} things={things} settings={settings} onSettings={onSettings} />
      ) : (
        <SolidPicker {...props} />
      )}
    </>
  )
}

/** Which solid your drawing is, how thick, and which side you see. Every picture is your own drawing. */
function SolidPicker({ thing, onChange }: Props) {
  const id = useId()
  const ways: [name: string, shape: SolidShape | null][] = [
    ['Flat', null],
    ['My shape', 'own'],
    ...(Object.keys(SOLIDS) as ReadySolid[]).map((shape): [string, SolidShape] => [SOLIDS[shape], shape]),
  ]
  const as = (shape: SolidShape | null) => (shape ? solidify(thing, shape) : flatten(thing))
  return (
    <>
      <div className="looks solids" role="group" aria-label="Shape in 3D">
        {ways.map(([name, shape]) => (
          <button
            key={name}
            type="button"
            aria-pressed={(thing.solid?.shape ?? null) === shape}
            onClick={() => onChange(as(shape))}
          >
            <SolidPicture thing={as(shape)} />
            {name}
          </button>
        ))}
      </div>
      {thing.solid && (
        <>
          <label className="field">
            Thickness
            <input
              type="range"
              min={THIN}
              max={THICK}
              step={0.01}
              value={deepOf(thing)}
              onChange={(event) => onChange(withSolid(thing, { deep: Number(event.target.value) }), `deep ${thing.id}`)}
            />
          </label>
          <p id={id} className="note">
            Look at it from here, or drag the round arrow to turn it any way
          </p>
          <div className="segments sides" role="group" aria-labelledby={id}>
            {Object.entries(SIDES).map(([name, turn]) => (
              <button
                key={name}
                type="button"
                aria-pressed={turn.every((d, i) => d === (thing.solid!.turn[i] ?? 0))}
                onClick={() => onChange(withSolid(thing, { turn }))}
              >
                {name}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}
