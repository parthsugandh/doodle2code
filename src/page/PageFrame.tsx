import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import './PageFrame.css'

// The page is always laid out this wide, then scaled to fit the screen.
const PAGE_WIDTH = 1024

type Props = {
  zoom?: number // how much of the room it takes; what is around it gives it that width
  corners?: ReactNode // lies on the corners of the sheet, always the same size
  children: ReactNode
}

/**
 * Shows its contents like a sheet of paper: turning the iPad makes the whole sheet
 * bigger or smaller, but nothing on it moves. That keeps ink on the words it was
 * drawn over, and never cuts it off. Zoom 1 is as wide as there is room for.
 */
export function PageFrame({ zoom = 1, corners, children }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ scale: 1, height: 0 })

  // A layout effect runs before the screen is painted, so there is no flash at the
  // wrong size. The observer then runs again whenever the iPad turns.
  useLayoutEffect(() => {
    const frameElement = frame.current
    const sheetElement = sheet.current
    if (!frameElement || !sheetElement) return

    const fit = () => {
      const scale = frameElement.clientWidth / PAGE_WIDTH
      // Scaling changes how the sheet looks but not the room it takes up,
      // so the frame has to be given the scaled height.
      setSize({ scale, height: sheetElement.offsetHeight * scale })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(frameElement)
    observer.observe(sheetElement)
    return () => observer.disconnect()
  }, [zoom])

  return (
    <div
      ref={frame}
      className="page-frame"
      style={
        {
          height: size.height,
          '--scale': size.scale,
          '--full': size.scale / zoom, // the scale at zoom 1
        } as CSSProperties
      }
    >
      <div className="sheet-edge">
        <div
          ref={sheet}
          className="sheet"
          style={{ width: PAGE_WIDTH, transform: `scale(${size.scale})` }}
        >
          {children}
        </div>
      </div>
      {corners}
    </div>
  )
}
