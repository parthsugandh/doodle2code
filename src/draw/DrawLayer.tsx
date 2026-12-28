import { memo, useEffect, useRef, useState } from 'react'
import '../ink/InkLayer.css'
import { strokeToPath, type InkPoint } from '../ink/stroke'
import { usePencil } from '../ink/usePencil'
import type { Point } from '../shape/geometry'
import { createStroke, type DrawnStroke, type StrokeStyle } from './drawing'
import { erase } from './erase'

export type Tool =
  | { kind: 'pen'; style: StrokeStyle }
  | { kind: 'eraser'; radius: number; wholeStrokes: boolean }

type Props = {
  strokes: DrawnStroke[]
  tool: Tool
  /** Called once for each finished stroke or rub, so that each is one step to undo. */
  onChange: (update: (strokes: DrawnStroke[]) => DrawnStroke[]) => void
}

export function DrawLayer({ strokes, tool, onChange }: Props) {
  const livePoints = useRef<InkPoint[]>([])
  const livePath = useRef<SVGPathElement>(null)
  const eraserRing = useRef<SVGCircleElement>(null)
  const frame = useRef(0)

  // While rubbing, this holds what is left. It only counts once the Pencil lifts.
  const rubbed = useRef<DrawnStroke[] | null>(null)
  const lastSpot = useRef<Point | null>(null)
  const [shownWhileRubbing, showWhileRubbing] = useState<DrawnStroke[] | null>(null)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // However many events arrive, draw at most once per screen refresh.
  function drawSoon(draw: () => void) {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(draw)
  }

  const { layer, events } = usePencil({
    onPoints(points) {
      if (tool.kind === 'pen') {
        const { size, thinning } = tool.style
        livePoints.current.push(...points)
        drawSoon(() => {
          livePath.current?.setAttribute('d', strokeToPath(livePoints.current, size, thinning))
        })
        return
      }
      for (const [x, y] of points) {
        const from = lastSpot.current ?? [x, y]
        rubbed.current = erase(rubbed.current ?? strokes, from, [x, y], tool.radius, tool.wholeStrokes)
        lastSpot.current = [x, y]
      }
      drawSoon(() => {
        const [x, y] = lastSpot.current ?? [0, 0]
        eraserRing.current?.setAttribute('cx', String(x))
        eraserRing.current?.setAttribute('cy', String(y))
        eraserRing.current?.setAttribute('visibility', 'visible')
        showWhileRubbing(rubbed.current)
      })
    },
    onEnd() {
      cancelAnimationFrame(frame.current)
      if (tool.kind === 'pen') {
        livePath.current?.setAttribute('d', '')
        const stroke = createStroke(livePoints.current, tool.style)
        livePoints.current = []
        onChange((all) => [...all, stroke])
        return
      }
      const left = rubbed.current
      rubbed.current = null
      lastSpot.current = null
      eraserRing.current?.setAttribute('visibility', 'hidden')
      showWhileRubbing(null)
      if (left) onChange(() => left)
    },
  })

  return (
    <div ref={layer} className="ink-layer" {...events}>
      <svg className="ink" aria-hidden="true">
        {(shownWhileRubbing ?? strokes).map((stroke) => (
          <StrokePath key={stroke.id} stroke={stroke} />
        ))}
        {tool.kind === 'pen' && <path ref={livePath} fill={tool.style.color} />}
        {tool.kind === 'eraser' && (
          <circle ref={eraserRing} className="eraser-ring" r={tool.radius} visibility="hidden" />
        )}
      </svg>
    </div>
  )
}

// memo skips strokes that have not changed, so a full page is as quick as an empty one.
const StrokePath = memo(function StrokePath({ stroke }: { stroke: DrawnStroke }) {
  return <path d={stroke.path} fill={stroke.color} />
})
