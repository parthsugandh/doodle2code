import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { StrokeStyle } from '../draw/drawing'
import { strokeToPath, type InkPoint } from '../ink/stroke'
import { usePencil } from '../ink/usePencil'
import type { Point } from '../shape/geometry'
import { eraseAdded, eraseThings, type Thing } from './things'

const PAGE_WIDTH = 1024 // the same as in PageFrame

type Props = {
  things: Thing[]
  style: StrokeStyle
  eraser: number | null // its radius, while it is the chosen tool
  others: string[] // what else draws besides the Pencil: 'mouse' or 'touch'
  onStart: () => void
  onStroke: (points: InkPoint[]) => void
  onErased: (left: Thing[]) => void
  onCancel: () => void // that was no stroke
  children: (shown: Thing[]) => ReactNode
}

/**
 * The page and everything on it. The Pencil draws anywhere here, even on top of things;
 * fingers go through to whatever they touch, unless you draw with them.
 */
export function Canvas(props: Props) {
  const { things, style, eraser, others, onStart, onStroke, onErased, onCancel, children } = props
  const livePoints = useRef<InkPoint[]>([])
  const livePath = useRef<SVGPathElement>(null)
  const ring = useRef<SVGCircleElement>(null)
  const frame = useRef(0)

  // While rubbing, this holds what is left. It only counts once the Pencil lifts.
  const rubbed = useRef<Thing[] | null>(null)
  const firstSpot = useRef<Point | null>(null)
  const lastSpot = useRef<Point | null>(null)
  const [shownWhileRubbing, showWhileRubbing] = useState<Thing[] | null>(null)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  /** Ink goes first. A picture or words only go if the whole rub touched no ink. */
  function whatIsLeft() {
    const left = rubbed.current
    return left === things && firstSpot.current ? eraseAdded(things, firstSpot.current, eraser ?? 0) : left
  }

  // However many events arrive, draw at most once per screen refresh.
  function drawSoon(draw: () => void) {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(draw)
  }

  function stopRubbing() {
    rubbed.current = null
    firstSpot.current = null
    lastSpot.current = null
    ring.current?.setAttribute('visibility', 'hidden')
    showWhileRubbing(null)
  }

  const { layer, events } = usePencil({
    others,
    // Rubbing begins at once. On an empty slide there is nothing to rub, only templates to tap.
    taps: eraser === null || things.length === 0,
    width: PAGE_WIDTH,
    onStart,
    onPoints(points) {
      if (eraser === null) {
        livePoints.current.push(...points)
        drawSoon(() => {
          livePath.current?.setAttribute('d', strokeToPath(livePoints.current, style.size, style.thinning))
        })
        return
      }
      for (const [x, y] of points) {
        firstSpot.current ??= [x, y]
        const from = lastSpot.current ?? [x, y]
        rubbed.current = eraseThings(rubbed.current ?? things, from, [x, y], eraser)
        lastSpot.current = [x, y]
      }
      drawSoon(() => {
        const [x, y] = lastSpot.current ?? [0, 0]
        ring.current?.setAttribute('cx', String(x))
        ring.current?.setAttribute('cy', String(y))
        ring.current?.setAttribute('visibility', 'visible')
        showWhileRubbing(whatIsLeft())
      })
    },
    onEnd() {
      cancelAnimationFrame(frame.current)
      if (eraser === null) {
        livePath.current?.setAttribute('d', '')
        const points = livePoints.current
        livePoints.current = []
        onStroke(points)
        return
      }
      const left = whatIsLeft()
      stopRubbing()
      if (left) onErased(left)
    },
    onCancel() {
      cancelAnimationFrame(frame.current)
      livePath.current?.setAttribute('d', '')
      livePoints.current = []
      stopRubbing()
      onCancel()
    },
  })

  return (
    <div ref={layer} className="canvas" {...events}>
      {children(shownWhileRubbing ?? things)}
      <svg className="live-ink" aria-hidden="true">
        <path ref={livePath} fill={style.color} />
        <circle ref={ring} className="eraser-ring" r={eraser ?? 0} visibility="hidden" />
      </svg>
    </div>
  )
}
