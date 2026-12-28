import { chance } from '../mosaic/chance'

export type Box = { left: number; top: number; right: number; bottom: number }
export type Grid = { columns: number; rows: number; side: number }

const SIDE = 78 // px, about; one row is as high as the space above the slide
const HIDDEN = 0.45 // a tile that is covered more than this does not count as seen

/** Square tiles that fill the desk exactly from left to right. */
export function gridFor(width: number, height: number): Grid {
  const columns = Math.max(5, Math.round(width / SIDE))
  const side = width / columns
  return { columns, rows: Math.ceil(height / side), side }
}

/** The tiles you can see around everything that lies on the desk, in an order that looks random. */
export function openTiles({ columns, rows, side }: Grid, covers: Box[]): number[] {
  const open: number[] = []
  for (let i = 0; i < columns * rows; i++) {
    const left = (i % columns) * side
    const top = Math.floor(i / columns) * side
    const covered = covers.reduce((sum, box) => {
      const across = Math.min(left + side, box.right) - Math.max(left, box.left)
      const down = Math.min(top + side, box.bottom) - Math.max(top, box.top)
      return sum + Math.max(0, across) * Math.max(0, down)
    }, 0)
    if (covered / side ** 2 < HIDDEN) open.push(i)
  }
  return open.sort((a, b) => chance(a + 40) - chance(b + 40))
}
