import { memo, useId } from 'react'
import type { DrawnStroke } from '../draw/drawing'
import { toText } from '../shape/geometry'

/** A color that changes when someone touches it only works as a style. */
const paint = (part: 'fill' | 'stroke', color: string) =>
  color.startsWith('var(') ? { style: { [part]: color } } : { [part]: color }

/** One stroke. With `drawsItself`, it appears as if the Pencil were drawing it again. */
export const Ink = memo(function Ink(props: { stroke: DrawnStroke; drawsItself?: boolean }) {
  const { path, color, size, isLine, points } = props.stroke
  const id = useId()
  // Saying every path is 1 long lets one animation draw them all, short or long.
  const pen = props.drawsItself ? { pathLength: 1, className: 'line draws' } : { className: 'line' }

  if (isLine) return <path {...pen} d={path} {...paint('stroke', color)} strokeWidth={size} />
  if (!props.drawsItself) return <path d={path} {...paint('fill', color)} />
  // A dot has no length to draw along, so it just appears.
  if (points.length === 1) return <path className="fill" d={path} {...paint('fill', color)} />
  // Sketched ink is an outline, not a line. So draw a wide line over its middle, and
  // only show the ink where that line has been.
  return (
    <>
      <mask id={id} maskUnits="userSpaceOnUse">
        <path
          {...pen}
          d={`M${points.map(([x, y]) => toText([x, y])).join(' L')}`}
          stroke="#fff"
          strokeWidth={size * 2.2}
        />
      </mask>
      <path d={path} {...paint('fill', color)} mask={`url(#${id})`} />
    </>
  )
})
