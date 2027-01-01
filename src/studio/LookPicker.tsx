import { ARRIVALS, arrivalOf, arrivalsFor, type Arrival } from '../motion/arrivals'
import { arrive } from '../motion/arrive.js'
import { PACES, type Route } from '../motion/routes'
import { Segments } from '../draw/Popover'
import { SURFACES, turnsItself } from './solids'
import { ThingLook } from './ThingLook'
import { answerOf, answerStyle, FEELS, feelOf, MOMENTS, SOLID_FEELS, type Feel, type Moment } from './touch'
import { canLook, LOOKS, MOTIONS, placeOf, type Look, type Motion, type Thing } from './things'

const ROOM = [68, 38] // the drawing fits in this, in the middle of its picture

/** Every look, shown on your own drawing. */
export function LookPicker({ thing, onPick }: { thing: Thing; onPick: (look: Look) => void }) {
  const { width, height } = placeOf({ ...thing, scale: 1 })
  const scale = Math.min(ROOM[0] / width, ROOM[1] / height)
  const anyClosed = canLook('glass', thing.strokes)
  const names = thing.solid ? SURFACES : LOOKS
  return (
    <>
      <div className="looks" role="group" aria-label="Effects">
        {(Object.keys(names) as Look[]).map((look) => (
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
            {names[look]}
          </button>
        ))}
      </div>
      {!anyClosed && <p className="note">Glass and Soft need a closed shape, such as an oval.</p>}
    </>
  )
}

type MotionProps = { thing: Thing; motions: Motion[]; onPick: (motion: Motion) => void }

/** Every motion, playing on your own drawing, so that you see what you pick. */
/** How it comes into view on the finished website. It shows itself when you pick one. */
export function ArrivalPicker({ thing, onPick }: { thing: Thing; onPick: (arrives: Arrival) => void }) {
  const ways = arrivalsFor(thing)
  const pick = (way: Arrival) => {
    onPick(way)
    const spot = document.querySelector<HTMLElement>(`.canvas [data-thing="${thing.id}"] > .thing-body`)
    // A moment later, because lines that draw themselves have to be there first.
    if (spot && way !== 'none' && !isCalm()) setTimeout(() => arrive(spot, way), 60)
  }
  const options = Object.fromEntries(ways.map((way) => [way, ARRIVALS[way]])) as Record<Arrival, string>
  return <Segments label="How it comes into view" options={options} value={arrivalOf(thing)} onChange={pick} />
}
const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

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
                <span className={`motion motion-${turnsItself({ ...thing, motion }) ? 'none' : motion}`}>
                  <ThingLook thing={{ ...thing, scale, motion }} plays="always" drawsItself={motion === 'draw'} />
                </span>
              </span>
            </span>
            {MOTIONS[motion]}
          </button>
        ))}
      </div>
      <p className="note">
        {thing.solid
          ? 'Turn and Float never stop. Follow looks at your visitor’s mouse or finger.'
          : 'Plays when someone taps it. Float never stops.'}
      </p>
    </>
  )
}

type RouteProps = { route?: Route; onDraw: () => void; onChange: (route: Route | undefined) => void }

/** You draw how it moves: a circle, an infinity sign, or any other line. */
export function RoutePicker({ route, onDraw, onChange }: RouteProps) {
  if (!route) {
    return (
      <>
        <p className="note">Draw a circle, an infinity sign or any line. It keeps moving along it.</p>
        <button type="button" className="use-logo" onClick={onDraw}>
          Draw the path
        </button>
      </>
    )
  }
  return (
    <>
      <Segments label="How fast" options={PACES} value={route.pace} onChange={(pace) => onChange({ ...route, pace })} />
      <div className="menu-rows">
        <button type="button" className="menu-row" onClick={onDraw}>
          Draw it again
        </button>
        <button type="button" className="menu-row danger-row" onClick={() => onChange(undefined)}>
          Take the path away
        </button>
      </div>
    </>
  )
}

/** What it does under your finger. Press the button on your slide to feel it. */
export function FeelPicker({ thing, onPick }: { thing: Thing; onPick: (feel: Feel) => void }) {
  return (
    <>
      <p className="note">When someone presses it</p>
      <Segments label="When pressed" options={thing.solid ? SOLID_FEELS : FEELS} value={feelOf(thing)} onChange={onPick} />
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
