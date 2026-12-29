import { useState } from 'react'
import { Popover } from '../draw/Popover'
import { zoomPlace, type Spot } from './dock'
import { ZOOMS } from './settings'
import { useScreen } from './useScreen'

type Props = {
  zoom: number
  spot: Spot // where the tools are
  few: boolean // the tools without a Pencil, which take less room
  onZoom: (zoom: number) => void
}

const percent = (zoom: number) => `${Math.round(zoom * 100)}%`

/** How big your slide is while you work on it. Visitors never notice. */
export function Zoom({ zoom, spot, few, onZoom }: Props) {
  const { side, bottom, small } = zoomPlace(spot, useScreen(), few)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const choices = (onPick: (zoom: number) => void) =>
    ZOOMS.map((one) => (
      <button key={one} type="button" aria-pressed={one === zoom} onClick={() => onPick(one)}>
        {percent(one)}
      </button>
    ))
  return (
    <>
      <div className="zoom" role="group" aria-label="Zoom" style={{ [side]: 16, bottom }}>
        {small ? (
          <button
            type="button"
            aria-label={`Zoom, now ${percent(zoom)}`}
            aria-expanded={anchor !== null}
            onClick={(event) => setAnchor(event.currentTarget.getBoundingClientRect())}
          >
            {percent(zoom)}
          </button>
        ) : (
          choices(onZoom)
        )}
      </div>
      {small && anchor && (
        <Popover title="Zoom" anchor={anchor} width={230} onClose={() => setAnchor(null)}>
          <div className="segments zooms" role="group" aria-label="How big your slide is">
            {choices((next) => {
              setAnchor(null)
              onZoom(next)
            })}
          </div>
        </Popover>
      )}
    </>
  )
}
