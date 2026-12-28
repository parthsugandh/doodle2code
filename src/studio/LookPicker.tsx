import { ThingLook } from './ThingLook'
import { canLook, LOOKS, MOTIONS, placeOf, type Look, type Motion, type Thing } from './things'

const ROOM = [68, 38] // the drawing fits in this, in the middle of its picture

/** Every look, shown on your own drawing. */
export function LookPicker({ thing, onPick }: { thing: Thing; onPick: (look: Look) => void }) {
  const { width, height } = placeOf({ ...thing, scale: 1 })
  const scale = Math.min(ROOM[0] / width, ROOM[1] / height)
  const anyClosed = canLook('glass', thing.strokes)
  return (
    <>
      <div className="looks" role="group" aria-label="Effects">
        {(Object.keys(LOOKS) as Look[]).map((look) => (
          <button
            key={look}
            type="button"
            className={`look-${look}`}
            aria-pressed={look === thing.look}
            disabled={!canLook(look, thing.strokes)}
            onClick={() => onPick(look)}
          >
            <span className="look-picture" aria-hidden="true">
              <span className="look-thing" style={{ width: width * scale, height: height * scale }}>
                <ThingLook thing={{ ...thing, look, scale }} />
              </span>
            </span>
            {LOOKS[look]}
          </button>
        ))}
      </div>
      {!anyClosed && <p className="note">Glass and Soft need a closed shape, such as an oval.</p>}
    </>
  )
}

type MotionProps = { thing: Thing; motions: Motion[]; onPick: (motion: Motion) => void }

/** Every motion, playing on your own drawing, so that you see what you pick. */
export function MotionPicker({ thing, motions, onPick }: MotionProps) {
  const { width, height } = placeOf({ ...thing, scale: 1 })
  const scale = Math.min(ROOM[0] / width, ROOM[1] / height)
  return (
    <>
      <div className="looks moves" role="group" aria-label="Motion">
        {motions.map((motion) => (
          <button key={motion} type="button" aria-pressed={motion === thing.motion} onClick={() => onPick(motion)}>
            <span className="look-picture" aria-hidden="true">
              <span className="look-thing" style={{ width: width * scale, height: height * scale }}>
                <span className={`motion motion-${motion}`}>
                  <ThingLook thing={{ ...thing, scale }} drawsItself={motion === 'draw'} />
                </span>
              </span>
            </span>
            {MOTIONS[motion]}
          </button>
        ))}
      </div>
      <p className="note">Plays when someone taps it. Float never stops.</p>
    </>
  )
}
