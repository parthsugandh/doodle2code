import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { zoomPlace, type Spot } from './dock'
import { MinusIcon, PlusIcon } from './icons'
import { pulledZoom, stepped } from './pullZoom'
import { ZOOM } from './settings'

type Props = {
  zoom: number
  spot: Spot // where the tools are
  few: boolean // the tools without a Pencil, which take less room
  onZoom: (zoom: number, held?: boolean) => void
}

const SLOP = 8 // px a finger may slip and still be tapping
const REST = 900 // ms after the last tap, it goes back to the corner of the slide
const theSlide = () => document.querySelector('.studio .page-frame')!

/**
 * At the corner under your slide: tap minus or plus, tap the number to go back to 100%, or pull
 * the corner to any size you like. Visitors never notice.
 */
export function Zoom({ zoom, spot, few, onZoom }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const pull = useRef<{ x: number; y: number; zoom: number; width: number; height: number } | null>(null)
  const resting = useRef(0) // while you tap it stays put, or the button would run away from your finger
  const pulled = useRef(false) // letting go after pulling is not a tap on a button
  const [held, setHeld] = useState(false)
  useEffect(() => () => clearTimeout(resting.current), [])

  const follow = useCallback(() => {
    if (resting.current || !box.current) return
    const screen = { width: innerWidth, height: innerHeight }
    const { left, top } = zoomPlace(theSlide().getBoundingClientRect(), spot, screen, few)
    box.current.style.translate = `${left}px ${top}px`
  }, [spot, few])

  // It follows the slide, so set the position directly instead of drawing everything again.
  useLayoutEffect(() => {
    follow()
    const observer = new ResizeObserver(follow)
    observer.observe(theSlide())
    addEventListener('scroll', follow, { capture: true, passive: true })
    addEventListener('resize', follow)
    return () => {
      observer.disconnect()
      removeEventListener('scroll', follow, { capture: true })
      removeEventListener('resize', follow)
    }
  })

  function tap(next: number) {
    clearTimeout(resting.current)
    resting.current = window.setTimeout(() => {
      resting.current = 0
      const from = box.current!.getBoundingClientRect()
      follow()
      const to = box.current!.getBoundingClientRect()
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      box.current!.animate(
        { transform: [`translate(${from.left - to.left}px, ${from.top - to.top}px)`, 'none'] },
        { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      )
    }, REST)
    onZoom(next)
  }

  function start(event: PointerEvent) {
    pulled.current = false
    // A quick mouse is off the button before it has moved twice. This way the button keeps hearing it.
    ;(event.target as Element).closest('button')?.setPointerCapture(event.pointerId)
    const { width, height } = theSlide().getBoundingClientRect()
    pull.current = { x: event.clientX, y: event.clientY, zoom, width, height }
  }

  function move(event: PointerEvent) {
    if (!pull.current) return
    const [dx, dy] = [event.clientX - pull.current.x, event.clientY - pull.current.y]
    if (!held) {
      if (Math.hypot(dx, dy) < SLOP) return
      pulled.current = true
      clearTimeout(resting.current)
      resting.current = 0
      setHeld(true)
    }
    onZoom(pulledZoom(pull.current, dx, dy), true)
  }

  function end() {
    pull.current = null
    setHeld(false)
  }

  return (
    <div
      ref={box}
      className={held ? 'zoom held' : 'zoom'}
      role="group"
      aria-label="How big you see your slide"
      onClickCapture={(event) => pulled.current && event.detail > 0 && event.stopPropagation()}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <button type="button" aria-label="Zoom out" aria-disabled={zoom <= ZOOM.least} onClick={() => tap(stepped(zoom, -1))}>
        <MinusIcon />
      </button>
      <button type="button" aria-label={`${percent(zoom)}, back to 100%`} title="Back to 100%" onClick={() => tap(1)}>
        {percent(zoom)}
      </button>
      <button type="button" aria-label="Zoom in" aria-disabled={zoom >= ZOOM.most} onClick={() => tap(stepped(zoom, 1))}>
        <PlusIcon />
      </button>
    </div>
  )
}

const percent = (zoom: number) => `${Math.round(zoom * 100)}%`
