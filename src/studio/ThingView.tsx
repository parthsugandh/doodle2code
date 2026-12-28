import { memo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Ink } from './Ink'
import { bodyOf, frameOf, kindOf, placeOf, resize, wordsStyle, type Thing } from './things'

type Props = {
  thing: Thing
  chosen: boolean
  trying: boolean // a visitor's view: buttons work, and nothing can be moved
  onChoose: (id: number) => void
  /** `gesture` is the same for one whole drag, so that it is one step to undo. */
  onChange: (thing: Thing, gesture: string) => void
  onGo: (section: string) => void
}

const SLOP = 5 // a finger may slip this far, in screen pixels, and still be tapping

/** Real HTML: a button is a <button>, and the ink is SVG inside it. */
export const ThingView = memo(function ThingView(props: Props) {
  const { thing, chosen, trying, onChoose, onChange, onGo } = props
  const drag = useRef<{ x: number; y: number; from: Thing; zoom: number; name: string } | null>(null)
  const dragged = useRef(false)
  // A new key makes React build the element again, which plays its animation again.
  const [plays, setPlays] = useState(0)

  const kind = kindOf(thing)
  const frame = frameOf(thing.strokes)
  const place = placeOf(thing)
  const body = bodyOf(thing.strokes)
  const drawsItself = thing.motion === 'draw'

  function tap() {
    if (dragged.current) return
    setPlays((n) => n + 1)
    if (!trying) onChoose(thing.id)
    else if (thing.goesTo) onGo(thing.goesTo)
  }

  // The Pencil always draws, so only a finger or a mouse can move things.
  function startDrag(event: PointerEvent<HTMLElement>) {
    dragged.current = false
    if (trying || !chosen || event.pointerType === 'pen') return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const page = event.currentTarget.closest<HTMLElement>('.canvas')!
    const zoom = page.getBoundingClientRect().width / page.offsetWidth
    const { clientX: x, clientY: y } = event
    drag.current = { x, y, from: thing, zoom, name: `drag ${event.timeStamp}` }
  }

  function moveTo(event: PointerEvent, change: (from: Thing, dx: number, dy: number) => Thing) {
    if (!drag.current) return
    const { x, y, from, zoom, name } = drag.current
    const [dx, dy] = [event.clientX - x, event.clientY - y]
    if (Math.hypot(dx, dy) > SLOP) dragged.current = true
    if (dragged.current) onChange(change(from, dx / zoom, dy / zoom), name)
  }

  const endDrag = () => (drag.current = null)

  const look = (
    <span key={`${thing.motion} ${plays}`} className={`motion motion-${thing.motion}`}>
      <svg viewBox={`${frame.left} ${frame.top} ${frame.width} ${frame.height}`} aria-hidden="true">
        {body && thing.fill && <path className="fill" d={body.path} fill={thing.fill} />}
        {thing.strokes.map((stroke) => (
          <Ink key={stroke.id} stroke={stroke} drawsItself={drawsItself} />
        ))}
      </svg>
      {kind === 'button' && <Words thing={thing} />}
    </span>
  )

  const events = {
    onClick: tap,
    onPointerDown: startDrag,
    onPointerMove: (event: PointerEvent) =>
      moveTo(event, (from, dx, dy) => ({ ...from, x: from.x + dx, y: from.y + dy })),
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  }

  return (
    <div
      className={`thing thing-${kind}${chosen && !trying ? ' chosen' : ''}`}
      data-thing={thing.id}
      style={{ left: place.left, top: place.top, width: place.width, height: place.height }}
    >
      {kind === 'button' ? (
        <button type="button" className="thing-body" {...events}>
          {look}
        </button>
      ) : (
        <div className="thing-body" {...events}>
          {look}
        </div>
      )}
      {chosen && !trying && (
        <span
          className="resize"
          onPointerDown={startDrag}
          onPointerMove={(event) =>
            moveTo(event, (from, dx, dy) => {
              const box = placeOf(from)
              const grown = (dx * box.width + dy * box.height) / (box.width ** 2 + box.height ** 2)
              return resize(from, from.scale * (1 + grown))
            })
          }
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        />
      )}
    </div>
  )
})

function Words({ thing }: { thing: Thing }) {
  const { x, y, size, color } = wordsStyle(thing)
  const frame = frameOf(thing.strokes)
  const style: CSSProperties = {
    left: (x - frame.left) * thing.scale,
    top: (y - frame.top) * thing.scale,
    fontSize: size * thing.scale,
    color,
  }
  return (
    <span className="words" style={style}>
      {thing.words}
    </span>
  )
}
