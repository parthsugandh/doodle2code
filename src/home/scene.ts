import { scrolled } from './motion'

/** One moving part of the page. The clock in main.ts only calls scenes that are on or near the screen. */
export type Scene = {
  root: Element
  /** Measures again after the screen turns or the fonts arrive. */
  layout?: () => void
  /** Puts everything where it belongs now. Returns true to be called again for the next frame. */
  draw: (now: number) => boolean | void
}

/** Some people ask their device for less motion. They get the same page, without things moving by themselves. */
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches

let paused = still
/** Whether the things that move by themselves are standing still. */
export const isPaused = () => paused

/** A button that stops everything that moves by itself, for people it distracts. */
export function setUpPause(button: HTMLButtonElement, onPlay: () => void) {
  if (still) return // nothing to stop
  const show = () => {
    button.ariaLabel = paused ? 'Play motion' : 'Pause motion'
    document.documentElement.classList.toggle('paused', paused)
  }
  button.onclick = () => {
    paused = !paused
    show()
    if (!paused) onPlay()
  }
  button.hidden = false
  show()
}

export function find<T extends Element = HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector)
  if (!found) throw new Error(`The home page has no ${selector}`)
  return found
}

/** How far a tall section has been scrolled through, from 0 to 1. */
export function through(section: Element): number {
  const { top, height } = section.getBoundingClientRect()
  return scrolled(top, height, innerHeight)
}

/** How far a section has risen into the screen: 0 while it is below, 1 when its top reaches the top. */
export function risen(section: Element): number {
  return Math.min(1, Math.max(0, 1 - section.getBoundingClientRect().top / innerHeight))
}

export const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)]
