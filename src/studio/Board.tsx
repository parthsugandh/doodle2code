import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Leaving } from './useGlide'

const MOVE = { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }

type BoardProps = { many: boolean; small: boolean; children: ReactNode }

/** The slides on the desk: only the open one or, zoomed out, a few of them, next to each other as soon as they fit. */
export function Board({ many, small, children }: BoardProps) {
  const board = useRef<HTMLDivElement>(null)
  const before = useRef<{ open?: string; columns: number; spots: Map<string, [left: number, top: number]> } | null>(
    null,
  )

  // When one more fits in a row they all get another place, so let them glide there instead of jump.
  // While you zoom, useGlide does it.
  useLayoutEffect(() => {
    const cells = [...board.current!.querySelectorAll<HTMLElement>('.cell:not(.leaving)')]
    const open = cells.find((cell) => cell.classList.contains('open'))
    // Counted from the open slide, because that one stays where it is while you zoom.
    const spots = new Map(
      cells.map((cell): [string, [number, number]] => [
        cell.dataset.slide!,
        [cell.offsetLeft + cell.offsetWidth / 2, cell.offsetTop - (open?.offsetTop ?? 0)],
      ]),
    )
    const columns = cells.filter((cell) => cell.offsetTop === cells[0].offsetTop).length
    const last = before.current
    before.current = { open: open?.dataset.slide, columns, spots }
    if (!last || last.open !== open?.dataset.slide || board.current!.closest('[data-gliding]')) return
    if ((last.columns === columns && last.spots.size === cells.length) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const cell of cells) {
      const [from, to] = [last.spots.get(cell.dataset.slide!), spots.get(cell.dataset.slide!)!]
      if (!from) continue
      // It can still be on its way from the last time.
      const { e, f } = new DOMMatrix(getComputedStyle(cell).transform)
      cell.animate({ transform: [`translate(${from[0] - to[0] + e}px, ${from[1] - to[1] + f}px)`, 'none'] }, MOVE)
    }
  })

  return (
    <div ref={board} className={`board${many ? ' many' : ''}${small ? ' small' : ''}`}>
      {children}
    </div>
  )
}

type CellProps = {
  slide: string
  shown: boolean // or ready for when there is room for it
  leaving?: Leaving extends Map<string, infer At> ? At : never
  open: boolean
  many: boolean
  width: number // 1 is all the room there is
  onOpen: () => void
  children: ReactNode
}

/** One slide on the desk, with what belongs to it. Whatever you touch it with first opens it, and then does its work. */
export function Cell({ slide, shown, leaving, open, many, width, onOpen, children }: CellProps) {
  // How it comes in is decided when it does, or it would come in again every time you open another one.
  const [came, setCame] = useState({ shown, comes: many ? 'around' : 'alone' })
  if (came.shown !== shown) setCame({ shown, comes: shown ? (many ? 'around' : 'alone') : came.comes })
  const take = open ? undefined : onOpen
  return (
    <div
      className={leaving ? 'cell leaving' : !shown ? 'parked' : open ? 'cell open' : 'cell'}
      data-slide={slide}
      data-comes={came.comes}
      style={leaving ? { left: leaving.left, top: leaving.top, width: leaving.width } : { width: `${width * 100}%` }}
      onPointerDownCapture={take}
      onFocusCapture={take}
      onClickCapture={take}
    >
      {children}
    </div>
  )
}
