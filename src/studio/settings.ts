import { useEffect, useState } from 'react'
import type { Finish } from '../draw/shapes'
import { isUpright, type Edge, type Spot } from './dock'
import { USUAL } from './phones'

/** The thinnest and thickest each tool can be. */
export const SIZES = { pencil: [2, 24], eraser: [10, 90] } as const
export type Tool = keyof typeof SIZES | 'reshape'

/** How big you see your slide while you work on it. At its biggest there is still some room around it. */
export const ZOOM = { least: 0.5, most: 1.2 }

const DEFAULTS = {
  color: '#0f2ef1',
  colors: ['#14161c', '#0f2ef1', '#d9482b', '#e9a820', '#2c7a5b'], // always on the palette
  presets: [
    '#14161c', '#5b6070', '#9aa0ae', '#d5d8df', '#ffffff',
    '#0f2ef1', '#5a7bff', '#12b5cb', '#2c7a5b', '#8cbf5a',
    '#d9482b', '#f2766b', '#ff9ecb', '#8f5bd6', '#3f2a7a',
    '#e9a820', '#f7dd72', '#b9733c', '#6b3e26', '#f3ead8',
  ],
  recent: [] as string[],
  size: 6,
  eraser: 32,
  finish: 'smooth' as Finish,
  spot: 'bottom' as Spot, // of the tools
  strip: 'top' as Edge, // where your slides lie
  stripHome: null as Edge | null, // the side they go back to once your slide is small enough again
  pushedFrom: null as Spot | null, // where the tools were before your slides took that side
  inSight: false, // the arrows, zoom and "Pull for more room", also when you are not near them
  zoom: 1,
  phone: USUAL, // which one See website shows
  draws: null as boolean | null, // with a Pencil; null until you or a Pencil says so
}

export type Settings = typeof DEFAULTS

const STORAGE_KEY = 'doodle2code.studio'

/** Your tools, remembered on this iPad between visits. With settings of its own, such as for the tour, nothing is remembered. */
export function useSettings(own?: Partial<Settings>) {
  const [settings, setSettings] = useState(() => (own ? { ...load(), ...own } : load()))
  const remembers = !own

  useEffect(() => {
    if (!remembers) return
    // Saving makes the browser wait, so do it once things have settled, not mid-animation.
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
      } catch {
        // Storage can be full or turned off. Drawing still works; it just won't remember.
      }
    }, 800)
    return () => clearTimeout(timer)
  }, [settings, remembers])

  const change = (part: Partial<Settings>) => setSettings((all) => ({ ...all, ...part }))
  return [settings, change] as const
}

function load(): Settings {
  try {
    // A phone is so small that a slide begins at its biggest there.
    const zoom = innerWidth < 600 ? ZOOM.most : DEFAULTS.zoom
    const stored = localStorage.getItem(STORAGE_KEY)
    const all: Settings = { ...DEFAULTS, zoom, ...JSON.parse(stored ?? '{}') }
    if (!(all.zoom >= ZOOM.least && all.zoom <= ZOOM.most)) all.zoom = zoom
    return all.zoom > 1 && isUpright(all.strip) ? { ...all, strip: 'top', stripHome: all.strip } : all
  } catch {
    return DEFAULTS
  }
}
