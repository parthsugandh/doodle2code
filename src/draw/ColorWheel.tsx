import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { discToSquare, hexToHsv, hsvToHex, hsvToRgb, squareToDisc, type Hsv } from './color'

const SIZE = 210
const CENTER = SIZE / 2
const RING = 98 // distance from the middle to the middle of the ring
const DISC = 72

/** The ring chooses the hue. The disc chooses how strong and how bright it is. */
export function ColorWheel({ color, onPick }: { color: string; onPick: (hex: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const dragging = useRef<'ring' | 'disc' | null>(null)

  // Greys have no hue, so the hue would jump to red when you drag through them.
  // Remember our own answer for as long as it still matches the colour.
  const [chosen, setChosen] = useState<Hsv>(() => hexToHsv(color))
  const hsv = hsvToHex(chosen) === color ? chosen : hexToHsv(color)

  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (context) paintDisc(context, hsv.h)
  }, [hsv.h])

  function pick(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - box.left - CENTER
    const y = event.clientY - box.top - CENTER
    const away = Math.hypot(x, y)
    dragging.current ??= away > (RING + DISC) / 2 ? 'ring' : 'disc'

    let next: Hsv
    if (dragging.current === 'ring') {
      next = { ...hsv, h: ((Math.atan2(-y, x) * 180) / Math.PI + 360) % 360 }
    } else {
      const shrink = Math.max(1, away / DISC) // past the edge counts as on the edge
      const [across, down] = discToSquare(x / DISC / shrink, y / DISC / shrink)
      next = { ...hsv, s: (across + 1) / 2, v: (1 - down) / 2 }
    }
    setChosen(next)
    onPick(hsvToHex(next))
  }

  const angle = (hsv.h * Math.PI) / 180
  const [u, v] = squareToDisc(hsv.s * 2 - 1, 1 - hsv.v * 2)

  return (
    <div
      className="wheel"
      style={{ width: SIZE, height: SIZE }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        pick(event)
      }}
      onPointerMove={(event) => dragging.current && pick(event)}
      onPointerUp={() => (dragging.current = null)}
      onPointerCancel={() => (dragging.current = null)}
    >
      <div className="wheel-ring" />
      <canvas ref={canvas} width={DISC * 4} height={DISC * 4} style={{ width: DISC * 2 }} />
      <span
        className="wheel-handle"
        style={{
          left: CENTER + RING * Math.cos(angle),
          top: CENTER - RING * Math.sin(angle),
          background: '#fff',
        }}
      />
      <span
        className="wheel-handle"
        style={{ left: CENTER + u * DISC, top: CENTER + v * DISC, background: color }}
      />
    </div>
  )
}

function paintDisc(context: CanvasRenderingContext2D, h: number) {
  const { width } = context.canvas
  const image = context.createImageData(width, width)
  for (let row = 0; row < width; row++) {
    for (let column = 0; column < width; column++) {
      const u = (column / width) * 2 - 1
      const v = (row / width) * 2 - 1
      if (Math.hypot(u, v) > 1) continue
      const [across, down] = discToSquare(u, v)
      const rgb = hsvToRgb({ h, s: (across + 1) / 2, v: (1 - down) / 2 })
      image.data.set([...rgb, 255], (row * width + column) * 4)
    }
  }
  context.putImageData(image, 0, 0)
}
