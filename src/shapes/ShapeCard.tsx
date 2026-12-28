import { memo, useMemo } from 'react'
import { strokeToPath } from '../ink/stroke'
import { boundsOf } from '../shape/geometry'
import { smoothPath } from '../shape/smoothPath'
import type { DrawnShape } from './drawnShape'

type Props = {
  drawn: DrawnShape
  smoothness: number
  thickness: number
  onChoose: (id: number, usePerfect: boolean) => void
}

/** One shape: what you drew beside what it became. */
// memo skips cards whose props did not change, so drawing shape 20 does not redo the other 19.
export const ShapeCard = memo(function ShapeCard({ drawn, smoothness, thickness, onChoose }: Props) {
  const { id, points, shape, perfect, usePerfect } = drawn
  const ink = useMemo(() => strokeToPath(points, thickness), [points, thickness])
  const smooth = useMemo(() => smoothPath(shape, smoothness), [shape, smoothness])
  const view = useMemo(() => viewBoxFor(drawn), [drawn])
  const result = usePerfect && perfect ? perfect.path : smooth

  return (
    <li className="shape-card">
      <figure>
        <svg viewBox={view} className="shape-ink" role="img" aria-label="What you drew">
          <path d={ink} />
        </svg>
        <figcaption>What you drew</figcaption>
      </figure>
      <figure>
        <svg viewBox={view} className="shape-result" role="img" aria-label="Result">
          <path d={result} strokeWidth={thickness} />
        </svg>
        <figcaption>{usePerfect && perfect ? `Perfect ${perfect.name}` : 'Result'}</figcaption>
      </figure>
      <div className="shape-choice" role="group" aria-label="Version to use">
        <button type="button" aria-pressed={!usePerfect} onClick={() => onChoose(id, false)}>
          My shape
        </button>
        <button
          type="button"
          aria-pressed={usePerfect}
          disabled={!perfect}
          onClick={() => onChoose(id, true)}
        >
          {perfect ? 'Perfect' : 'No perfect version'}
        </button>
      </div>
    </li>
  )
})

// Small shapes are shown at the size they were drawn; big ones shrink to fit.
const MIN_WIDTH = 220
const MIN_HEIGHT = 160
const MARGIN = 24 // room for the thickest line, and for a perfect shape poking out a little

function viewBoxFor({ points }: DrawnShape) {
  const { left, top, right, bottom } = boundsOf(points.map(([x, y]) => [x, y]))
  const width = Math.max(MIN_WIDTH, right - left + 2 * MARGIN)
  const height = Math.max(MIN_HEIGHT, bottom - top + 2 * MARGIN)
  return `${(left + right - width) / 2} ${(top + bottom - height) / 2} ${width} ${height}`
}
