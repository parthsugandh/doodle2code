import { Segments } from '../draw/Popover'
import { ThingLook } from './ThingLook'
import { answerOf, answerStyle, FEELS, MOMENTS, type Feel, type Moment } from './touch'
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

/** What it does under your finger. Press the button on your slide to feel it. */
export function FeelPicker({ thing, onPick }: { thing: Thing; onPick: (feel: Feel) => void }) {
  return (
    <>
      <p className="note">When someone presses it</p>
      <Segments label="When pressed" options={FEELS} value={thing.touch?.feel ?? 'shrink'} onChange={onPick} />
    </>
  )
}

type MomentProps = { thing: Thing; value: Moment; onChange: (moment: Moment) => void }

/** Your own button as it looks at every moment. The color you pick is for the chosen one. */
export function MomentPicker({ thing, value, onChange }: MomentProps) {
  const { width, height } = placeOf({ ...thing, scale: 1 })
  const scale = Math.min(ROOM[0] / width, ROOM[1] / height)
  const answer = answerOf(thing)
  return (
    <div className="looks moments" role="group" aria-label="When">
      {(Object.keys(MOMENTS) as Moment[]).map((moment) => (
        <button key={moment} type="button" aria-pressed={moment === value} onClick={() => onChange(moment)}>
          <span className="look-picture" aria-hidden="true">
            <span className="look-thing" data-shows={moment} style={{ width: width * scale, height: height * scale }}>
              <span className="thing-body" data-feel="still" style={answerStyle(answer)}>
                <ThingLook thing={{ ...thing, scale }} answer={answer} />
              </span>
            </span>
          </span>
          {MOMENTS[moment]}
        </button>
      ))}
    </div>
  )
}
