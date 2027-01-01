import { memo, useId, type ReactNode } from 'react'
import { contrast } from '../draw/color'
import { chance, pickBy } from '../mosaic/chance'
import { SHAPE_NAMES, SHAPES, type ShapeName } from '../mosaic/shapes'
import { paletteOf, type Design } from '../studio/designs'
import { pencilAt } from './pixelPencil'

const WIDTH = 1024 // the same as in PageFrame
const PHONE = 390 // the same as in phone.ts, which also keeps room for the shapes
const LIGHT = '#f0f0ee'
const DARK = '#101010'
const WAVES = 24 // the squares go away in this many steps

const FINE = ['grid', 'gather', 'arc'] // arts with fine dots all over the slide
const ARC = 1300 // the ticks lie on a circle this big
const ARC_TOP = 318

type Props = {
  design: Design
  height: number
  phone?: boolean
  before?: string // the color of the slide before this one
}

/** What lies behind everything on a slide with a template: shapes from the mosaic, in the slide's own colors. */
export const SlideArt = memo(function SlideArt({ design, height, phone, before }: Props) {
  const { paper, card, ink, bits } = paletteOf(design)
  // A scribble and pixels begin in the color of the slide before, if that is another one and the words can be read on it.
  const begins = [before, ...bits].find((color) => color && color !== paper && contrast(color, ink) > 4) ?? paper
  const id = useId()
  const width = phone ? PHONE : WIDTH

  const shape = (name: ShapeName, x: number, y: number, size: number, fill: string, turn = 0) => (
    <path d={SHAPES[name]} fill={fill} transform={`translate(${x} ${y}) scale(${size / 100}) rotate(${turn} 50 50)`} />
  )
  /** A shape on its own. In the finished website it grows, and some turn while you scroll. */
  const loose = (...[name, x, y, size, fill, turn]: Parameters<typeof shape>) => (
    <g key={`${x} ${y}`} className="bit">
      {name === 'flower' ? <g className="turns">{shape(name, x, y, size, fill, turn)}</g> : shape(name, x, y, size, fill, turn)}
    </g>
  )
  /** Tiles from a corner to the right and bottom edges, unless they end sooner. */
  const tiles = (left: number, top: number, side: number, quiet = false, right = width, bottom = height, flies = false) => {
    const columns = Math.round((right - left) / side)
    const rows = Math.ceil((bottom - top) / side)
    return Array.from({ length: columns * rows }, (_, n): ReactNode => {
      const [x, y] = [left + (n % columns) * side, top + Math.floor(n / columns) * side]
      const back = quiet ? paper : pickBy([...bits, paper], n + 3)
      const front = quiet ? card : pickBy(bits.filter((c) => c !== back), n + 40)
      const turn = Math.floor(chance(n + 90) * 4) * 90
      const tile = (
        <g key={n} className="bit tile">
          {!quiet && <rect x={x} y={y} width={side + 0.5} height={side + 0.5} fill={back} />}
          <g>{shape(pickBy(SHAPE_NAMES, n + 11), x, y, side, front, turn)}</g>
        </g>
      )
      if (!flies) return tile
      const far = (salt: number, most: number) => Math.round((chance(n * 7 + left + salt) - 0.5) * 2 * most)
      return (
        <g key={n} data-scroll="gather" data-from={`${far(1, width * 0.6)} ${far(2, height * 0.5)} ${far(3, 200)} ${((y - top) / (bottom - top)).toFixed(2)}`}>
          {tile}
        </g>
      )
    })
  }
  /** One thick line that goes up and down the whole slide, from side to side. */
  const scribble = () => {
    const rows = Math.ceil(height / 190) + 1
    const turn = width * 0.16
    const step = height / (rows - 1)
    const line = Array.from({ length: rows }, (_, n) => {
      const [y, next] = [n * step, (n + 1) * step]
      const [from, to] = n % 2 ? [width, 0] : [0, width]
      const out = n % 2 ? -turn : turn
      const across = `C${width * (n % 2 ? 0.66 : 0.34)} ${y - 34} ${width * (n % 2 ? 0.34 : 0.66)} ${y + 42} ${to} ${y}`
      return `${n === 0 ? `M${from - turn} ${y}L${from} ${y}` : ''}${across}${n < rows - 1 ? `C${to + out} ${y} ${to + out} ${next} ${to} ${next}` : ''}`
    })
    return <path data-scroll="paint" d={line.join('')} pathLength="1" strokeDasharray="1 1.1" fill="none" stroke={paper} strokeWidth={step + 110} strokeLinecap="round" />
  }
  /** Squares in the color of the slide before. They only show while you scroll to this one. */
  const pixels = (side: number) => {
    const columns = Math.ceil(width / side)
    const rows = Math.ceil(height / side)
    const waves = Array.from({ length: WAVES }, () => '')
    for (let n = 0; n < columns * rows; n++) {
      const [x, y] = [n % columns, Math.floor(n / columns)]
      // From the bottom up.
      const at = (chance(n * 3 + 5) + (1 - y / rows) * 0.9) / 1.9
      waves[Math.min(WAVES - 1, Math.floor(at * WAVES))] += `M${x * side} ${y * side}h${side}v${side}h-${side}z`
    }
    return waves.map((d, n) => <path key={n} data-scroll="pixel" data-from={((n + 1) / WAVES).toFixed(3)} opacity="0" d={d} fill={begins} shapeRendering="crispEdges" />)
  }
  const pencil = (x: number, y: number, tall: number, lean: number) => (
    <g key={x} className="bit">
      {pencilAt(x, y, tall, lean).map(([color, d]) => (
        <path key={color} d={d} fill={color} />
      ))}
    </g>
  )
  /** A window with a website in it, in a frame of tiles. You can lay your own picture over it. */
  const frame = (left: number, top: number, wide: number, tall: number) => {
    const edge = wide * 0.012
    const side = wide / 17
    const at = (x: number, y: number): [number, number] => [left + edge + x * wide, top + edge + y * wide]
    const colors = [bits[1], bits[2], bits[3], bits[4], DARK, bits[1]]
    const bar = (x: number, y: number, length: number, thick: number, fill: string) => {
      const [bx, by] = at(x, y)
      return <rect key={`${x} ${y}`} x={bx} y={by} width={length * wide} height={thick * wide} rx={(thick * wide) / 2} fill={fill} />
    }
    const window = { x: left + edge + 2 * side, y: top + edge + side * 1.1, width: wide - 2 * edge - 4 * side, height: tall - 2 * edge - 2.2 * side }
    return (
      <>
        <defs>
          <clipPath id={`${id}frame`}>
            <rect x={left + edge} y={top + edge} width={wide - 2 * edge} height={tall - 2 * edge} rx={edge * 1.6} />
          </clipPath>
        </defs>
        {colors.map((fill, n) => (
          <rect key={n} x={left + ((n % 3) * wide) / 3} y={top + (Math.floor(n / 3) * tall) / 2} width={wide / 3 + 0.5} height={tall / 2 + 0.5} rx={edge * 1.8} fill={fill} />
        ))}
        <g clipPath={`url(#${id}frame)`}>
          <rect x={left} y={top} width={wide} height={tall} fill={LIGHT} />
          {tiles(left + edge, top + edge, side, false, left + edge + side * 17, top + tall)}
        </g>
        <rect {...window} rx={edge * 1.2} fill="#ffffff" stroke={DARK} strokeWidth={wide * 0.002} />
        {bar(0.17, 0.12, 0.1, 0.014, DARK)}
        {[0.56, 0.64, 0.72].map((x) => bar(x, 0.122, 0.05, 0.009, '#c9c9c4'))}
        {[0.3, 0.25, 0.28].map((length, n) => bar(0.17, 0.2 + n * 0.046, length, 0.03, DARK))}
        {[0.27, 0.22].map((length, n) => bar(0.17, 0.355 + n * 0.022, length, 0.01, '#c9c9c4'))}
        {bar(0.17, 0.415, 0.13, 0.044, bits[0] === '#ffffff' ? DARK : bits[0])}
        {loose('circle', ...at(0.57, 0.2), wide * 0.2, bits[1])}
        {loose('arch', ...at(0.52, 0.29), wide * 0.14, bits[2])}
        {loose('flower', ...at(0.66, 0.33), wide * 0.13, bits[3])}
      </>
    )
  }

  return (
    <svg className="slide-art" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" data-scroll={design.art === 'frame' ? 'stand' : undefined}>
      {FINE.includes(design.art) && (
        <>
          <defs>
            <pattern id={`${id}dots`} width="32" height="32" patternUnits="userSpaceOnUse" x={(width % 32) / 2}>
              <circle cx="16" cy="16" r="1.3" fill={ink} opacity="0.16" />
            </pattern>
          </defs>
          <rect width={width} height={height} fill={`url(#${id}dots)`} />
        </>
      )}
      {design.art === 'gather' && !phone && (
        <>
          <rect x="92" y="96" width="840" height="400" rx="4" fill={card} stroke={ink} strokeWidth="2" />
          {tiles(532, 96, 100, false, 932, 496, true)}
          {tiles(92, 508, 70, false, 932, 578, true)}
        </>
      )}
      {design.art === 'gather' && phone && tiles(0, height - 292.5, 97.5, false, width, height, true)}
      {design.art === 'frame' && (phone ? frame(16, height - 262, 358, 232) : frame(82, height - 610, 860, 560))}
      {design.art === 'scribble' && (
        <>
          <rect width={width} height={height} fill={begins} />
          {scribble()}
        </>
      )}
      {design.art === 'pixels' && (
        <>
          {!phone && pencil(128, height * 0.42, 300, -0.5)}
          {!phone && pencil(896, height * 0.42, 300, 0.42)}
          {pixels(phone ? 15 : 24)}
        </>
      )}
      {design.art === 'arc' && !phone && (
        <path
          data-scroll="wheel"
          data-from={`512 ${ARC_TOP + ARC}`}
          d={Array.from({ length: 129 }, (_, n) => {
            const a = ((n - 64) * 0.6 * Math.PI) / 180
            const at = (r: number) => `${(512 + Math.sin(a) * r).toFixed(1)} ${(ARC_TOP + ARC - Math.cos(a) * r).toFixed(1)}`
            return `M${at(ARC)}L${at(ARC - 13)}`
          }).join('')}
          stroke={ink}
          strokeWidth="2"
          fill="none"
        />
      )}
      {design.art === 'side' && (phone ? tiles(0, height - 195, 97.5) : tiles(664, 0, 120))}
      {design.art === 'wall' && (phone ? tiles(0, height - 292.5, 97.5) : tiles(72, height - 330, 110, false, width - 72))}
      {design.art === 'strip' && (phone ? tiles(0, height - 97.5, 97.5) : tiles(0, height - 128, 128))}
      {design.art === 'tiles' && tiles(0, 0, phone ? 97.5 : 128, true)}
      {design.art === 'flower' &&
        (phone ? loose('flower', 130, height - 215, 300, bits[1]) : loose('flower', 600, height / 2 - 270, 540, bits[1]))}
      {design.art === 'corners' && phone && (
        <>
          {loose('quarter', 294, 0, 96, bits[0], 90)}
          {loose('quarter', 0, height - 120, 120, bits[1], 270)}
          {loose('star', 132, height - 62, 48, bits[2])}
        </>
      )}
      {design.art === 'corners' && !phone && (
        <>
          {loose('quarter', 784, 0, 240, bits[0], 90)}
          {loose('circle', 700, 34, 84, bits[1])}
          {loose('quarter', 0, height - 240, 240, bits[1], 270)}
          {loose('star', 252, height - 116, 92, bits[2])}
        </>
      )}
      {design.art === 'sunrise' && phone && (
        <>
          {loose('circle', 35, height - 150, 320, bits[0])}
          {loose('circle', 95, height - 96, 200, bits[1])}
        </>
      )}
      {design.art === 'sunrise' && !phone && (
        <>
          {loose('circle', 212, height - 210, 600, bits[0])}
          {loose('circle', 332, height - 120, 360, bits[1])}
        </>
      )}
      {design.art === 'dots' &&
        Array.from({ length: Math.floor(width / 64) * Math.floor(height / 64) }, (_, n) => (
          <circle key={n} cx={(phone ? 35 : 32) + (n % Math.floor(width / 64)) * 64} cy={32 + Math.floor(n / Math.floor(width / 64)) * 64} r="3.5" fill={bits[1]} />
        ))}
    </svg>
  )
})
