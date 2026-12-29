import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MinusIcon, PlusIcon } from './icons'
import { stepped } from './pullZoom'
import { ZOOM } from './settings'
import { useGoal, type Goal } from './useGlide'

type Props = { goal: Goal; onZoom: (zoom: number) => void }

const AGAIN = 700 // ms in which another tap on the same spot does the same

/** Under your slide: minus, plus, and the number to go back to 100%. Visitors never notice. */
export function Zoom({ goal, onZoom }: Props) {
  const zoom = useGoal(goal)
  // The buttons move along with the slide. When you tap a few times in a row they would slip away
  // from under your finger, so for a moment the spot you tapped keeps working.
  const [spot, setSpot] = useState<{ x: number; y: number; way: 1 | -1 } | null>(null)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  function step(way: 1 | -1, at: { clientX: number; clientY: number; detail: number }) {
    onZoom(stepped(zoom, way))
    if (!at.detail) return // from a keyboard
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setSpot(null), AGAIN)
    setSpot({ x: at.clientX, y: at.clientY, way })
  }

  return (
    <div className="zoom" role="group" aria-label="How big you see your slide">
      <button type="button" aria-label="Zoom out" aria-disabled={zoom <= ZOOM.least} onClick={(event) => step(-1, event)}>
        <MinusIcon />
      </button>
      <button type="button" aria-label={`${percent(zoom)}, back to 100%`} title="Back to 100%" onClick={() => onZoom(1)}>
        {percent(zoom)}
      </button>
      <button type="button" aria-label="Zoom in" aria-disabled={zoom >= ZOOM.most} onClick={(event) => step(1, event)}>
        <PlusIcon />
      </button>
      {spot &&
        createPortal(
          <div className="zoom-again" style={{ left: spot.x, top: spot.y }} onClick={(event) => step(spot.way, event)} />,
          document.querySelector('.studio')!,
        )}
    </div>
  )
}

const percent = (zoom: number) => `${Math.round(zoom * 100)}%`
