import { useEffect, useState } from 'react'
import type { StrokeStyle } from './drawing'

// The page is A4, 210 mm wide, and always 1024 units across (see PageFrame). So a
// millimetre here is a millimetre on the paper, however big the page looks on screen.
export const MM = 1024 / 210
export const PAGE_HEIGHT = 297 * MM

export const PENS = { fountain: 'Fountain Pen', ball: 'Ball Pen', brush: 'Brush Pen' }
export type Pen = keyof typeof PENS

export const PAPER_COLORS = { white: 'White', cream: 'Off-white', black: 'Dark' }
export const PAPER_PATTERNS = { blank: 'Blank', dotted: 'Dotted', grid: 'Grid' }
export type Paper = { color: keyof typeof PAPER_COLORS; pattern: keyof typeof PAPER_PATTERNS }

export const THINNEST = 0.1
export const THICKEST = 2
export const ERASER_SIZES = [6, 16, 40] // how wide, in mm

const DEFAULTS = {
  tool: 'pen' as 'pen' | 'shape' | 'eraser',
  pen: 'ball' as Pen,
  sensitivity: { fountain: 0.5, brush: 1 }, // the ball pen ignores pressure
  sizes: [0.4, 0.8, 1.6], // in mm
  size: 1, // which of the sizes is chosen; the same goes for color and eraser
  colors: ['#000000', '#1d2b53', '#0f2ef1', '#e2412f', '#f28c28', '#f7d325', '#2f9e63', '#d9b3ff', '#ffffff'],
  color: 0,
  presets: [
    '#000000', '#5c5c5c', '#949494', '#c9c9c9', '#ffffff',
    '#7a1f8f', '#d10f0f', '#f2545b', '#ff8a80', '#f7931e',
    '#0a6cff', '#0b3d91', '#0b6b4f', '#7bc043', '#fff176',
    '#8088ff', '#c77dff', '#ff9ecb', '#4dd0e1', '#6b3e1a',
  ],
  recent: [] as string[],
  eraser: 1,
  wholeStrokes: false,
  paper: { color: 'white', pattern: 'blank' } as Paper,
}

export type Settings = typeof DEFAULTS

const STORAGE_KEY = 'doodle2code.drawing-tools'

/** Your pens, colours and paper, remembered on this iPad between visits. */
export function useSettings() {
  const [settings, setSettings] = useState(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // Storage can be full or turned off. Drawing still works; it just won't remember.
    }
  }, [settings])

  const change = (part: Partial<Settings>) => setSettings((all) => ({ ...all, ...part }))
  return [settings, change] as const
}

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

export function thinningOf({ pen, sensitivity }: Pick<Settings, 'pen' | 'sensitivity'>) {
  if (pen === 'ball') return 0
  return pen === 'fountain' ? 0.6 * sensitivity.fountain : 0.95 * sensitivity.brush
}

export function strokeStyleOf(settings: Settings): StrokeStyle {
  return {
    color: settings.colors[settings.color],
    size: settings.sizes[settings.size] * MM,
    thinning: thinningOf(settings),
  }
}

export function replaceAt<T>(list: T[], index: number, value: T) {
  return list.map((item, i) => (i === index ? value : item))
}

export function formatMm(size: number) {
  return `${size.toFixed(2).replace(/0$/, '')} mm`
}
