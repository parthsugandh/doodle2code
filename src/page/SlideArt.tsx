import { memo, type ReactNode } from 'react'
import { chance, pickBy } from '../mosaic/chance'
import { SHAPE_NAMES, SHAPES, type ShapeName } from '../mosaic/shapes'
import { paletteOf, type Design } from '../studio/designs'

const WIDTH = 1024 // the same as in PageFrame
const PHONE = 390 // the same as in phone.ts, which also keeps room for the shapes

/** What lies behind everything on a slide with a template: shapes from the mosaic, in the slide's own colors. */
export const SlideArt = memo(function SlideArt({ design, height, phone }: { design: Design; height: number; phone?: boolean }) {
  const { paper, card, bits } = paletteOf(design)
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
  const tiles = (left: number, top: number, side: number, quiet = false, right = width, bottom = height) => {
    const columns = Math.round((right - left) / side)
    const rows = Math.ceil((bottom - top) / side)
    return Array.from({ length: columns * rows }, (_, n): ReactNode => {
      const [x, y] = [left + (n % columns) * side, top + Math.floor(n / columns) * side]
      const back = quiet ? paper : pickBy([...bits, paper], n + 3)
      const front = quiet ? card : pickBy(bits.filter((c) => c !== back), n + 40)
      const turn = Math.floor(chance(n + 90) * 4) * 90
      return (
        <g key={n} className="bit tile">
          {!quiet && <rect x={x} y={y} width={side + 0.5} height={side + 0.5} fill={back} />}
          <g>{shape(pickBy(SHAPE_NAMES, n + 11), x, y, side, front, turn)}</g>
        </g>
      )
    })
  }

  return (
    <svg className="slide-art" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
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
