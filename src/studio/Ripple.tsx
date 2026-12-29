import { useId, useMemo, type RefObject } from 'react'
import { brightness } from '../draw/color'
import { bodyOf, faceOf, frameOf, type Thing } from './things'

/** Where the ring shows: only inside the shape you drew. */
export function Ripple({ thing, circle }: { thing: Thing; circle: RefObject<SVGCircleElement | null> }) {
  const id = useId()
  const { strokes, content } = thing
  const body = useMemo(() => bodyOf(strokes), [strokes])
  if (content || !body) return null
  const { left, top, width, height } = frameOf(strokes)
  const face = faceOf(thing)
  const color = !face ? strokes[0].color : brightness(face) > 0.6 ? '#000' : '#fff'
  return (
    <svg className="ripple" viewBox={`${left} ${top} ${width} ${height}`} aria-hidden="true">
      <clipPath id={id}>
        <path d={body.path} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <circle ref={circle} r="1" fill={color} opacity="0" />
      </g>
    </svg>
  )
}
