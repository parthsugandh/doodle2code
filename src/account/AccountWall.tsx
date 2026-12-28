import { memo, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { chance, pickBy } from '../mosaic/chance'
import { BRIGHT, COLOR, SHAPE_NAMES, SHAPES } from '../mosaic/shapes'

const TILE = 104 // px, about
const FROM_START = 0.3 // the share of tiles that is in color before you type

/** A mosaic that fills with color while you type, around one website on two devices. */
export function AccountWall({ filled }: { filled: number }) {
  const holder = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = holder.current!
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const { columns, rows, side } = useMemo(() => {
    const columns = Math.max(5, Math.round(size.width / TILE))
    const side = size.width / columns
    return { columns, rows: side ? Math.ceil(size.height / side) : 0, side }
  }, [size])
  const share = FROM_START + (1 - FROM_START) * filled
  return (
    <div ref={holder} className="account-wall" aria-hidden="true">
      <svg className="tiles" width={columns * side} height={rows * side} viewBox={`0 0 ${columns * 100} ${rows * 100}`}>
        {Array.from({ length: columns * rows }, (_, i) => (
          <g key={i} transform={`translate(${(i % columns) * 100} ${Math.floor(i / columns) * 100})`}>
            <Tile n={i} lit={chance(i + 40) < share} />
          </g>
        ))}
      </svg>
      <Devices />
    </div>
  )
}

const Tile = memo(function Tile({ n, lit }: { n: number; lit: boolean }) {
  const back = pickBy(BRIGHT, n)
  const front = pickBy([...BRIGHT, COLOR.ink].filter((c) => c !== back), n + 500)
  const path = SHAPES[pickBy(SHAPE_NAMES, n + 200)]
  const turn = Math.floor(chance(n + 900) * 4) * 90
  return (
    <>
      <path d={path} fill="#dfe0da" transform={`rotate(${turn} 50 50)`} />
      <g className={lit ? 'lit' : 'unlit'}>
        <rect width="100.5" height="100.5" fill={back} />
        <path d={path} fill={front} transform={`rotate(${turn} 50 50)`} />
      </g>
    </>
  )
})

const BLOB = 'M30 64C20 28 78 12 152 15c80 2 134 16 130 51-3 38-68 50-142 48C70 113 38 97 30 64z'

/** The same page on a tablet and a phone. The button is drawn on the first, then shows up on the second. */
function Devices() {
  return (
    <svg className="devices" viewBox="0 0 520 400">
      <path className="device" d="M34 30C150 22 300 26 420 27 436 28 443 36 443 52 446 130 444 220 442 298 441 314 432 320 418 321 290 325 160 322 44 321 28 320 21 312 20 298 17 210 19 130 20 50 20 38 24 31 34 30Z" />
      <Page x={52} y={62} scale={1} delay={0.5} />
      <path className="device" d="M392 142C420 138 460 139 484 141 497 142 503 149 503 162 505 228 504 300 502 364 501 377 495 382 483 383 455 385 420 385 394 383 381 382 376 376 375 363 373 300 374 228 375 163 375 150 380 143 392 142Z" />
      <Page x={390} y={168} scale={0.52} delay={1.5} />
    </svg>
  )
}

function Page({ x, y, scale, delay }: { x: number; y: number; scale: number; delay: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <text className="page-title" y="40">
        Made
      </text>
      <text className="page-title" y="84">
        by hand
      </text>
      <rect y="106" width="150" height="9" rx="4.5" fill="#dcdcd8" />
      <rect y="124" width="112" height="9" rx="4.5" fill="#dcdcd8" />
      <g className="drawn" style={{ '--delay': `${delay}s` } as CSSProperties} transform="translate(-14 146) scale(.62)">
        <path d={BLOB} />
        <text x="156" y="78" textAnchor="middle">
          Shop now
        </text>
      </g>
    </g>
  )
}
