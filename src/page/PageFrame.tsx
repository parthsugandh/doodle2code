import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import './PageFrame.css'
import { PAGE_WIDTH, sheetAt } from './sheet'

type Props = {
  width?: number // of the sheet, before scaling; a phone has a narrower one
  zoom?: number // how much of the room it takes; what is around it gives it that width
  corners?: ReactNode // lies on the corners of the sheet, always the same size
  children: ReactNode
}

/**
 * Shows its contents like a sheet of paper: turning the iPad makes the whole sheet
 * bigger or smaller, but nothing on it moves. That keeps ink on the words it was
 * drawn over, and never cuts it off. Zoom 1 is as wide as there is room for.
 */
export function PageFrame({ width = PAGE_WIDTH, zoom = 1, corners, children }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  // The scale at zoom 1, and how tall the sheet is before scaling. Zooming changes neither.
  const [size, setSize] = useState({ full: 1, tall: 0 })

  // A layout effect runs before the screen is painted, so there is no flash at the
  // wrong size. The observer then runs again whenever the iPad turns.
  useLayoutEffect(() => {
    const frameElement = frame.current
    const sheetElement = sheet.current
    if (!frameElement || !sheetElement) return
    const room = frameElement.closest('.board') ?? frameElement

    const fit = () => {
      const full = parseFloat(getComputedStyle(room).width) / width
      const tall = sheetElement.offsetHeight
      setSize((last) => (last.full === full && last.tall === tall ? last : { full, tall }))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(room)
    observer.observe(sheetElement)
    return () => observer.disconnect()
  }, [width])

  const { scale, height, transform } = sheetAt(size.full, size.tall, zoom)
  return (
    <div
      ref={frame}
      className="page-frame"
      style={{ height, '--scale': scale, '--full': size.full, '--tall': size.tall } as CSSProperties}
    >
      <div className="sheet-shadow" style={{ width, height: size.tall, transform }} />
      <div className="sheet-edge">
        <div ref={sheet} className="sheet" style={{ width, transform }}>
          {children}
        </div>
      </div>
      {corners}
    </div>
  )
}
