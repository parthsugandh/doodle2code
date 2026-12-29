import { useEffect, useState, type RefObject } from 'react'
import { nearAt } from './near'

const INTRO = 4000 // ms in which everything shows, so that you know it is there
const FADE = 300
const LINGER = 500 // before it goes again, so that nothing flickers
const TOUCHED = 2500 // a finger does not hover, so what it touched stays a little longer
const CONTROLS = '.zoom, .stretch, .zoom-again'

/**
 * Hides what lies around your slide until you come near it. That only works with a mouse, or a
 * Pencil that an iPad notices before it touches the screen. So everything stays in sight until
 * one of those shows up. Straight on the page, because it happens while you move.
 */
export function useNear(page: RefObject<HTMLElement | null>, inSight: boolean): boolean {
  const [hovers, setHovers] = useState(false)
  useEffect(() => {
    let moves = 0
    const look = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || event.buttons !== 0 || (moves += 1) < 3) return
      setHovers(true)
      removeEventListener('pointermove', look)
    }
    addEventListener('pointermove', look, { passive: true })
    return () => removeEventListener('pointermove', look)
  }, [])

  const hides = hovers && !inSight
  useEffect(() => {
    if (!hides) return
    const studio = page.current!.closest<HTMLElement>('.studio')!
    let frame = 0
    let leaving = 0
    let settled = 0
    // First it fades out, and only then the buttons move to where they will show up.
    const start = setTimeout(
      () => {
        studio.dataset.calm = 'fading'
        settled = window.setTimeout(() => (studio.dataset.calm = 'on'), FADE)
      },
      Math.max(0, INTRO - performance.now()),
    )

    const show = (near: string) => {
      clearTimeout(leaving)
      leaving = 0
      if (studio.dataset.near === near) return
      studio.dataset.near = near
      if (near !== 'middle') studio.dataset.side = near.split(' ')[1]
    }
    const leave = (wait: number) => {
      if (!studio.dataset.near) return
      clearTimeout(leaving)
      leaving = window.setTimeout(() => {
        leaving = 0
        delete studio.dataset.near
      }, wait)
    }
    const find = ({ target, clientX, clientY }: PointerEvent) => {
      if (target instanceof Element && target.closest(CONTROLS)) return studio.dataset.near ?? ''
      const slide = studio.querySelector('.cell.open .page-frame')?.getBoundingClientRect()
      return slide ? nearAt(slide, clientX, clientY) : ''
    }
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || event.buttons !== 0) return // you are pulling, or drawing
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const near = find(event)
        if (near) show(near)
        else if (!leaving) leave(LINGER)
      })
    }
    const down = (event: PointerEvent) => {
      const near = find(event)
      if (near) show(near)
    }
    // The slide may have changed under it, so what you just used is still there to use again.
    const up = () => leave(TOUCHED)
    addEventListener('pointermove', move, { passive: true })
    addEventListener('pointerdown', down, { passive: true, capture: true })
    addEventListener('pointerup', up, { passive: true, capture: true })
    return () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerdown', down, { capture: true })
      removeEventListener('pointerup', up, { capture: true })
      cancelAnimationFrame(frame)
      clearTimeout(leaving)
      clearTimeout(start)
      clearTimeout(settled)
      for (const name of ['calm', 'near', 'side']) delete studio.dataset[name]
    }
  }, [hides, page])
  return hovers
}
