import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { chance, pickBy } from '../mosaic/chance'
import { BRIGHT, COLOR, SHAPE_NAMES, SHAPES } from '../mosaic/shapes'
import { bodyOf, faceOf, frameOf, type Thing } from './things'
import { useScreen } from './useScreen'
import { gridFor, openTiles } from './wall'

const LIT = 0.3 // the share of tiles that is in color
const MOST = 40 // drawings on the wall

type Props = {
  things: Thing[] // everything you drew, on all slides
  slide: string
  height: number // of the slide
  zoom: number
  asleep: boolean // while you draw, it steps back
  born: number | null // the thing that was just finished; a wave starts there
}

/** The desk: a mosaic around the slide. What you draw becomes a part of it. */
export function Wall(props: Props) {
  return (
    <div className={props.asleep ? 'wall asleep' : 'wall'} aria-hidden="true">
      <Tiles {...props} />
    </div>
  )
}

const Tiles = memo(
  function Tiles({ things, slide, height, zoom, born }: Props) {
    const holder = useRef<SVGSVGElement>(null)
    const screen = useScreen()
    const grid = useMemo(() => gridFor(screen.width, screen.height), [screen])
    const [open, setOpen] = useState<number[]>([])

    // What lies on the desk is only in its place a moment after it changed.
    useEffect(() => {
      let here = true
      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(async () => {
          const moving = document.querySelector('.page-frame')?.getAnimations() ?? []
          await Promise.allSettled(moving.map((animation) => animation.finished))
          if (!here) return
          const covers = document.querySelectorAll('.canvas > .ground, .brand, .slides, .tubes button, .try')
          setOpen(openTiles(grid, [...covers].map((cover) => cover.getBoundingClientRect())))
        })
      })
      return () => {
        here = false
        cancelAnimationFrame(frame)
      }
    }, [grid, slide, height, zoom])

    // A wave through the tiles, from the new drawing or from the row of slides.
    const before = useRef({ slide, born })
    useEffect(() => {
      const { slide: lastSlide, born: lastBorn } = before.current
      before.current = { slide, born }
      const isNew = born !== null && born !== lastBorn
      if (!holder.current || (!isNew && slide === lastSlide)) return
      const from = isNew ? document.querySelector(`.canvas [data-thing="${born}"]`) : document.querySelector('.slides')
      if (from) wave(holder.current, from.getBoundingClientRect())
    }, [slide, born])

    const drawings = useMemo(() => {
      const drawn = things.filter((t) => t.strokes.length > 0).slice(-MOST).reverse()
      return new Map(open.slice(0, drawn.length).map((tile, i) => [tile, drawn[i]]))
    }, [things, open])

    const { columns, rows, side } = grid
    const seed = [...slide].reduce((sum, letter) => sum * 7 + letter.charCodeAt(0), 0) % 1000
    return (
      <svg ref={holder} width={columns * side} height={rows * side}>
        {Array.from({ length: columns * rows }, (_, i) => {
          const drawing = drawings.get(i)
          return (
            <svg key={i} x={(i % columns) * side} y={Math.floor(i / columns) * side} width={side} height={side} viewBox="0 0 100 100">
              <g className="wall-tile">
                {drawing ? <DrawnTile thing={drawing} /> : <ShapeTile n={i + seed} low={i >= columns * (rows - 3)} />}
              </g>
            </svg>
          )
        })}
      </svg>
    )
  },
  // Nothing changes on the wall until the Pencil rests.
  (before, after) =>
    after.asleep ||
    (before.things === after.things &&
      before.slide === after.slide &&
      before.height === after.height &&
      before.zoom === after.zoom &&
      before.born === after.born),
)

/** The low ones often shine through the tools, where black would look like a smudge. */
function ShapeTile({ n, low }: { n: number; low: boolean }) {
  const lit = chance(n + 70) < LIT
  const back = lit && chance(n + 80) < 0.5 ? pickBy(BRIGHT, n) : null
  const front = lit ? pickBy([...BRIGHT, low ? COLOR.rose : COLOR.ink].filter((c) => c !== back), n + 500) : 'var(--pale)'
  const turn = Math.floor(chance(n + 900) * 4) * 90
  return (
    <>
      {back && <rect width="100" height="100" fill={back} />}
      <path d={SHAPES[pickBy(SHAPE_NAMES, n + 200)]} fill={front} transform={`rotate(${turn} 50 50)`} />
    </>
  )
}

/** One of your own drawings, on a color that it stands out from. */
function DrawnTile({ thing }: { thing: Thing }) {
  const { strokes } = thing
  const { left, top, width, height } = frameOf(strokes)
  const face = faceOf(thing)
  const body = bodyOf(strokes)
  const used = [face, ...strokes.map((s) => s.color)]
  const back = pickBy([COLOR.sun, COLOR.rose, COLOR.mint, COLOR.sky, COLOR.white].filter((c) => !used.includes(c)), thing.id)
  return (
    <>
      <rect width="100" height="100" fill={back} />
      <svg x="14" y="14" width="72" height="72" viewBox={`${left} ${top} ${width} ${height}`} overflow="visible">
        {body && face && <path d={body.path} fill={face} />}
        {strokes.map(({ id, path, isLine, color, size }) =>
          isLine ? (
            <path key={id} className="line" d={path} stroke={color} strokeWidth={size} />
          ) : (
            <path key={id} d={path} fill={color} />
          ),
        )}
      </svg>
    </>
  )
}

function wave(holder: SVGSVGElement, from: DOMRect) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const [x, y] = [from.left + from.width / 2, from.top + from.height / 2]
  for (const tile of holder.querySelectorAll('.wall-tile')) {
    const box = tile.parentElement!.getBoundingClientRect()
    const away = Math.hypot(box.left + box.width / 2 - x, box.top + box.height / 2 - y)
    tile.animate([{ transform: 'none' }, { transform: 'scale(0.1) rotate(-90deg)', offset: 0.35 }, { transform: 'none' }], {
      duration: 620,
      delay: away * 0.5,
      easing: 'cubic-bezier(.3,0,.3,1)',
    })
  }
}
