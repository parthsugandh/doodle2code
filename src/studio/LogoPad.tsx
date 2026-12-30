import { useRef, useState, type PointerEvent } from 'react'
import { strokeToPath } from '../ink/stroke'
import { UndoIcon } from './icons'
import { LOGO_LINE, type LogoLine } from './ownLogo'
import { Swatches } from './Swatches'

const SIZE = [304, 150] // units across and down
// What you drew stays, for when you closed the window by accident or want to change it.
let draft: { website: string; lines: LogoLine[] } = { website: '', lines: [] }

type Props = {
  website: string // which one this logo is for
  colors: string[]
  busy: boolean
  onUse: (lines: LogoLine[]) => void
}

/** A small sheet of paper for your logo. A finger draws here too, until it notices a Pencil. */
export function LogoPad({ website, colors, busy, onUse }: Props) {
  const [lines, setLines] = useState(draft.website === website ? draft.lines : [])
  const [color, setColor] = useState(colors[0])
  const drawing = useRef<number | null>(null)
  const hasPencil = useRef(false)

  const change = (next: LogoLine[]) => {
    draft = { website, lines: next }
    setLines(next)
  }

  function pointsOf(event: PointerEvent<SVGSVGElement>): LogoLine['points'] {
    const box = event.currentTarget.getBoundingClientRect()
    const scale = SIZE[0] / box.width
    const all = event.nativeEvent.getCoalescedEvents?.() ?? []
    return (all.length > 0 ? all : [event.nativeEvent]).map(({ clientX, clientY, pressure }) => [
      (clientX - box.left) * scale,
      (clientY - box.top) * scale,
      event.pointerType === 'pen' ? pressure : 0.5, // a finger and a mouse do not press
    ])
  }

  function start(event: PointerEvent<SVGSVGElement>) {
    if (event.pointerType === 'pen') hasPencil.current = true
    else if (hasPencil.current && event.pointerType === 'touch') return // your hand, resting
    // The Pencil takes over from a hand that came down first.
    const over = drawing.current !== null
    if (over && event.pointerType !== 'pen') return
    drawing.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    const points = pointsOf(event)
    change([...(over ? lines.slice(0, -1) : lines), { points, color, path: strokeToPath(points, LOGO_LINE) }])
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    if (event.pointerId !== drawing.current) return
    const more = pointsOf(event)
    setLines((all) => {
      const last = all.at(-1)
      if (!last) return all
      const points = [...last.points, ...more]
      const next = [...all.slice(0, -1), { ...last, points, path: strokeToPath(points, LOGO_LINE) }]
      draft = { website, lines: next }
      return next
    })
  }

  function stop(event: PointerEvent<SVGSVGElement>) {
    if (event.pointerId === drawing.current) drawing.current = null
  }

  return (
    <>
      <div className="logo-pad">
        <svg
          viewBox={`0 0 ${SIZE.join(' ')}`}
          role="img"
          aria-label="Draw your logo here"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={stop}
          onPointerCancel={stop}
        >
          {lines.map(({ path, color }, i) => (
            <path key={i} d={path} fill={color} />
          ))}
        </svg>
        {lines.length === 0 && <span>Draw it here</span>}
        {lines.length > 0 && (
          <button type="button" aria-label="Undo the last line" onClick={() => change(lines.slice(0, -1))}>
            <UndoIcon />
          </button>
        )}
      </div>
      <Swatches label="Color" colors={colors} value={color} onPick={setColor} />
      <button type="button" className="use-logo" disabled={busy || lines.length === 0} onClick={() => onUse(lines)}>
        Use this logo
      </button>
    </>
  )
}
