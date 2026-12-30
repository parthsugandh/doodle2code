import { ThingLook } from './ThingLook'
import { placeOf, type Thing } from './things'

const ROOM = [38, 34] // the drawing fits in this, in the middle of its picture

/** A small picture of your own drawing, for a button that turns it into this. */
export function SolidPicture({ thing }: { thing: Thing }) {
  const { width, height } = placeOf({ ...thing, scale: 1 })
  const scale = Math.min(ROOM[0] / width, ROOM[1] / height)
  return (
    <span className="look-picture" aria-hidden="true">
      <span className="look-thing" style={{ width: width * scale, height: height * scale }}>
        <ThingLook thing={{ ...thing, kind: 'icon', scale }} />
      </span>
    </span>
  )
}
