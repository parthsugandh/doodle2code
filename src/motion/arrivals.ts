import type { Site } from '../studio/site'
import { kindOf, type Thing } from '../studio/things'
import type { Way } from './arrive.js'

/** How a thing can come into view. The names are what you see in the app. */
export const ARRIVALS = { rise: 'Rise', up: 'Up', pop: 'Pop', side: 'Side', flip: 'Flip', drop: 'Drop', draw: 'Draw', light: 'Light', none: 'Still' }
export type Arrival = Way | 'none'

/** The ways that suit a thing. The first one is for when you did not choose. */
export function arrivalsFor(thing: Thing): Arrival[] {
  const { content, solid } = thing
  if (content?.type === 'text' && content.folds) return ['up', 'side', 'none']
  if (content?.type === 'text') return content.font === 'heading' ? ['rise', 'up', 'side', 'light', 'none'] : ['up', 'rise', 'side', 'light', 'none']
  if (content || kindOf(thing) === 'box') return ['up', 'pop', 'side', 'none']
  if (solid) return ['pop', 'up', 'side', 'none']
  return thing.motion === 'draw' ? ['draw', 'pop', 'up', 'side', 'flip', 'drop', 'none'] : ['pop', 'up', 'side', 'flip', 'drop', 'draw', 'none']
}

/** Work saved by a newer version may have a way that this one does not know. */
export function arrivalOf(thing: Thing): Arrival {
  const ways = arrivalsFor(thing)
  return ways.find((way) => way === thing.arrives) ?? ways[0]
}

/** What data-arrives says in the HTML, or nothing for what is simply there. */
export const arrivesAs = (thing: Thing, site: Pick<Site, 'still'>): Way | undefined => {
  const way = arrivalOf(thing)
  return site.still || way === 'none' ? undefined : way
}

/** The sample website is not made of things, so its parts say it here. */
export function markSample(ground: Element) {
  for (const part of ground.querySelectorAll<HTMLElement>('h1, h2')) part.dataset.arrives = 'rise'
  for (const part of ground.querySelectorAll<HTMLElement>('.sample-lead, h2 + p, li, .hero-picture')) part.dataset.arrives = 'up'
}
