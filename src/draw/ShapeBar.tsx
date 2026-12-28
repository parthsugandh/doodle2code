import { Segments } from './Popover'
import type { ShapeInfo } from './shapes'

const VERSIONS = { mine: 'My shape', perfect: 'Perfect' }

type Props = {
  shape: ShapeInfo
  onChange: (change: Partial<Pick<ShapeInfo, 'usePerfect' | 'smoothness'>>) => void
  onDelete: () => void
}

/** Choices for the shape you just drew or tapped. */
export function ShapeBar({ shape, onChange, onDelete }: Props) {
  const { perfect, usePerfect, smoothness } = shape
  return (
    <div className="shape-bar" role="group" aria-label="Shape">
      {perfect ? (
        <Segments
          label="Version"
          options={VERSIONS}
          value={usePerfect ? 'perfect' : 'mine'}
          onChange={(version) => onChange({ usePerfect: version === 'perfect' })}
        />
      ) : (
        <span>My shape</span>
      )}
      {perfect && usePerfect ? (
        <span className="shape-name">{perfect.name}</span>
      ) : (
        <label className="smoothness">
          Smoothness
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={smoothness}
            onChange={(event) => onChange({ smoothness: Number(event.target.value) })}
          />
        </label>
      )}
      <button type="button" className="danger" onClick={onDelete}>
        Delete
      </button>
    </div>
  )
}
