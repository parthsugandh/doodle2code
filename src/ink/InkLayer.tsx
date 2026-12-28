import { useEffect, useRef } from 'react'
import { strokeToPath, type InkPoint } from './stroke'
import { usePencil } from './usePencil'
import './InkLayer.css'

export type Stroke = {
  points: InkPoint[] // what the Pencil did, kept so step 2 can clean it up
  path: string // what we draw on screen
}

type Props = {
  strokes: Stroke[]
  thickness: number // for new strokes; finished ones keep their own
  onStroke: (stroke: Stroke) => void
}

/** A see-through sheet over the page. The Pencil draws on it; the browser scrolls it for fingers. */
export function InkLayer({ strokes, thickness, onStroke }: Props) {
  const livePoints = useRef<InkPoint[]>([])
  const livePath = useRef<SVGPathElement>(null)
  const frame = useRef(0)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const { layer, events } = usePencil({
    onPoints(points) {
      livePoints.current.push(...points)
      // However many events arrive, draw at most once per screen refresh.
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(() => {
        livePath.current?.setAttribute('d', strokeToPath(livePoints.current, thickness))
      })
    },
    onEnd() {
      cancelAnimationFrame(frame.current)
      livePath.current?.setAttribute('d', '')
      const points = livePoints.current
      livePoints.current = []
      onStroke({ points, path: strokeToPath(points, thickness) })
    },
  })

  return (
    <div ref={layer} className="ink-layer" {...events}>
      <svg className="ink" aria-hidden="true">
        {strokes.map((stroke, i) => (
          <path key={i} d={stroke.path} />
        ))}
        <path ref={livePath} />
      </svg>
    </div>
  )
}
