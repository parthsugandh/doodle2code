import { useState } from 'react'
import { readableOn } from '../draw/color'
import { Popover, Segments } from '../draw/Popover'
import { outlineFor, READY_SHAPES, type ReadyShape, type ReadyUse } from './readyShapes'

const USES: Record<ReadyUse, string> = { button: 'Button', icon: 'Plain shape' }
const WIDE = { square: [44, 44], rectangle: [76, 34], rounded: [76, 34], circle: [46, 46] } as const

type Props = {
  anchor: DOMRect
  beside: boolean
  color: string
  onPick: (shape: ReadyShape, use: ReadyUse) => void
  onClose: () => void
}

/** Ready-made shapes, for where there is no Pencil. */
export function ShapesCard({ anchor, beside, color, onPick, onClose }: Props) {
  const [use, setUse] = useState<ReadyUse>('button')
  return (
    <Popover title="Shapes" anchor={anchor} beside={beside} width={300} onClose={onClose}>
      <Segments label="What it is" options={USES} value={use} onChange={setUse} />
      <div className="ready-shapes">
        {(Object.keys(READY_SHAPES) as ReadyShape[]).map((shape) => {
          const [width, height] = WIDE[shape]
          return (
            <button key={shape} type="button" onClick={() => onPick(shape, use)}>
              <svg width="92" height="54" viewBox={`${width / 2 - 46} ${height / 2 - 27} 92 54`} aria-hidden="true">
                <path d={outlineFor(shape, width, height)} fill={color} />
                {use === 'button' && (
                  <text x={width / 2} y={height / 2 + 4} fill={readableOn(color)}>
                    Aa
                  </text>
                )}
              </svg>
              {READY_SHAPES[shape]}
            </button>
          )
        })}
      </div>
    </Popover>
  )
}
