import { useId } from 'react'
import { deepOf, flatten, SIDES, solidify, SOLIDS, withSolid, type ReadySolid, type SolidShape } from './solids'
import { ThingLook } from './ThingLook'
import { placeOf, type Thing } from './things'

const ROOM = [38, 34] // the drawing fits in this, in the middle of its picture
const THIN = 0.04
const THICK = 1.4

type Props = { thing: Thing; onChange: (thing: Thing, gesture?: string) => void }

/** Which solid your drawing is, how thick, and which side you see. Every picture is your own drawing. */
export function SolidPicker({ thing, onChange }: Props) {
  const id = useId()
  const { width, height } = placeOf({ ...thing, scale: 1 })
  const scale = Math.min(ROOM[0] / width, ROOM[1] / height)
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
            <span className="look-picture" aria-hidden="true">
              <span className="look-thing" style={{ width: width * scale, height: height * scale }}>
                <ThingLook thing={{ ...as(shape), kind: 'icon', scale }} />
              </span>
            </span>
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
