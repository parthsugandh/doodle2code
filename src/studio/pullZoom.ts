import { ZOOM } from './settings'

const CATCH = 0.02 // this close to 100%, it is 100%

/** Within the smallest and the biggest, and easy to stop at 100%. */
export function zoomNear(zoom: number): number {
  const kept = Math.min(ZOOM.most, Math.max(ZOOM.least, zoom))
  return Math.abs(kept - 1) < CATCH ? 1 : Math.round(kept * 1000) / 1000
}

/** At 100% it takes a bit more to get away, or a trembling finger would go in and out of it all the time. */
export const caught = (now: number, next: number) => (now === 1 && Math.abs(next - 1) < 2 * CATCH ? 1 : next)

export type Pull = {
  zoom: number
  width: number
  height: number
  across: number // how much this corner moves when the slide gets 1px wider
  down: number // and when it gets 1px taller
}

/** The zoom after pulling the corner of a slide this far, so that it stays under your finger. */
export function pulledZoom(from: Pull, dx: number, dy: number): number {
  const across = from.across
  const down = (from.down * from.height) / from.width
  const wider = (dx * across + dy * down) / (across ** 2 + down ** 2)
  return zoomNear(from.zoom * (1 + wider / from.width))
}

/** To the next ten, up (1) or down (-1). */
export function stepped(zoom: number, way: 1 | -1): number {
  const tens = Math.round(zoom * 1000) / 100
  return zoomNear((way > 0 ? Math.floor(tens) + 1 : Math.ceil(tens) - 1) / 10)
}
