import { memo, useEffect, useRef, useState } from 'react'
import '../ink/InkLayer.css'
import { strokeToPath, type InkPoint } from '../ink/stroke'
import { usePencil } from '../ink/usePencil'
import { boundsOf, type Point } from '../shape/geometry'
import { createStroke, type DrawnStroke, type StrokeStyle } from './drawing'
import { erase } from './erase'

export type Tool =
  | { kind: 'pen' | 'shape'; style: StrokeStyle }
  | { kind: 'eraser'; radius: number; wholeStrokes: boolean }

type Props = {
  strokes: DrawnStroke[]
  tool: Tool
  /** Called once for each finished stroke or rub, so that each is one step to undo. */
  onChange: (update: (strokes: DrawnStroke[]) => DrawnStroke[]) => void
  /** Called when the shape tool lifts; also for a tap, which selects instead of draws. */
  onShape: (points: InkPoint[]) => void
  selected?: DrawnStroke
}

export function DrawLayer({ strokes, tool, onChange, onShape, selected }: Props) {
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
      if (tool.kind !== 'eraser') {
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
      if (tool.kind !== 'eraser') {
        livePath.current?.setAttribute('d', '')
        const points = livePoints.current
        livePoints.current = []
        if (tool.kind === 'shape') return onShape(points)
        const stroke = createStroke(points, tool.style)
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
        {selected && <SelectionBox stroke={selected} />}
        {tool.kind !== 'eraser' && <path ref={livePath} fill={tool.style.color} />}
        {tool.kind === 'eraser' && (
          <circle ref={eraserRing} className="eraser-ring" r={tool.radius} visibility="hidden" />
        )}
      </svg>
    </div>
  )
}

// memo skips strokes that have not changed, so a full page is as quick as an empty one.
const StrokePath = memo(function StrokePath({ stroke }: { stroke: DrawnStroke }) {
  const { path, color, size, isLine } = stroke
  if (!isLine) return <path d={path} fill={color} />
  return <path className="line" d={path} stroke={color} strokeWidth={size} />
})

function SelectionBox({ stroke }: { stroke: DrawnStroke }) {
  const { left, top, right, bottom } = boundsOf(stroke.points)
  const margin = stroke.size / 2 + 8
  return (
    <rect
      className="selection"
      x={left - margin}
      y={top - margin}
      width={right - left + 2 * margin}
      height={bottom - top + 2 * margin}
      rx={6}
    />
  )
}
