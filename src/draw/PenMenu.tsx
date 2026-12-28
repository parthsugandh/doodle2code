import type { ReactNode } from 'react'
import { strokeToPath, type InkPoint } from '../ink/stroke'
import { BallIcon, BrushIcon, FountainIcon } from './icons'
import { Popover } from './Popover'
import { PENS, thinningOf, type Pen, type Settings } from './settings'

const ICONS: Record<Pen, ReactNode> = {
  fountain: <FountainIcon />,
  ball: <BallIcon />,
  brush: <BrushIcon />,
}

// A wave that is pressed hardest in the middle, to show what each pen does with pressure.
const SAMPLE: InkPoint[] = Array.from({ length: 60 }, (_, i) => {
  const t = i / 59
  return [20 + 160 * t, 40 + 20 * Math.sin((t * 1.6 + 0.45) * Math.PI * 1.25), Math.sin(t * Math.PI)]
})

type Props = {
  x: number
  settings: Settings
  change: (part: Partial<Settings>) => void
  onClose: () => void
}

export function PenMenu({ x, settings, change, onClose }: Props) {
  const { pen, sensitivity } = settings
  return (
    <Popover title={PENS[pen]} x={x} width={280} onClose={onClose}>
      <svg className="pen-sample" viewBox="0 0 200 80" aria-hidden="true">
        <path d={strokeToPath(SAMPLE, pen === 'ball' ? 4 : 9, thinningOf(settings))} />
      </svg>
      <h3>Pen style</h3>
      <div className="pen-styles" role="group" aria-label="Pen style">
        {(Object.keys(PENS) as Pen[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === pen}
            onClick={() => change({ pen: key })}
          >
            {ICONS[key]}
            {PENS[key]}
          </button>
        ))}
      </div>
      {pen !== 'ball' && (
        <label className="setting">
          <span>Pressure sensitivity</span>
          <output>{Math.round(sensitivity[pen] * 100)}%</output>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={sensitivity[pen]}
            onChange={(event) =>
              change({ sensitivity: { ...sensitivity, [pen]: Number(event.target.value) } })
            }
          />
        </label>
      )}
    </Popover>
  )
}
