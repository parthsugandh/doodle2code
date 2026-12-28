import type { CSSProperties } from 'react'
import { Ink } from './Ink'
import { bodyOf, frameOf, kindOf, placeOf, wordsStyle, type Thing } from './things'

/** How a thing looks, without anything you can press: its fill, its ink and its words. */
export function ThingLook({ thing, drawsItself }: { thing: Thing; drawsItself?: boolean }) {
  const frame = frameOf(thing.strokes)
  const body = bodyOf(thing.strokes)
  return (
    <>
      <svg viewBox={`${frame.left} ${frame.top} ${frame.width} ${frame.height}`} aria-hidden="true">
        {body && thing.fill && <path className="fill" d={body.path} fill={thing.fill} />}
        {thing.strokes.map((stroke) => (
          <Ink key={stroke.id} stroke={stroke} drawsItself={drawsItself} />
        ))}
      </svg>
      {kindOf(thing) === 'button' && <Words thing={thing} />}
    </>
  )
}

/** A still copy of a thing, in its place on the slide. */
export function ThingCopy({ thing }: { thing: Thing }) {
  const { left, top, width, height } = placeOf(thing)
  return (
    <span className={`thing-copy thing-${kindOf(thing)}`} style={{ left, top, width, height }}>
      <ThingLook thing={thing} />
    </span>
  )
}

function Words({ thing }: { thing: Thing }) {
  const { x, y, size, color } = wordsStyle(thing)
  const frame = frameOf(thing.strokes)
  const style: CSSProperties = {
    left: (x - frame.left) * thing.scale,
    top: (y - frame.top) * thing.scale,
    fontSize: size * thing.scale,
    color,
  }
  return (
    <span className="words" style={style}>
      {thing.words}
    </span>
  )
}
