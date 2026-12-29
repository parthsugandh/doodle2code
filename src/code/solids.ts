import { can3D, show, type Spec } from '../studio/solidStage'

/**
 * The 3D shapes of a website that was downloaded. This becomes one file of its own, 3d/engine.js,
 * that needs nothing else from the app. 3d/shapes.js says what to draw.
 */
type Shape = { across: number; spec: Spec }
declare global {
  interface Window {
    shapes: Record<string, { wide: Shape; phone?: Shape }>
  }
}

const phone = matchMedia('(width < 600px)')

function start(name: string) {
  const thing = document.querySelector<HTMLElement>(`.${name}`)
  const canvas = thing?.querySelector('canvas')
  if (!thing || !canvas) return
  const words = thing.querySelector<HTMLElement>('.words')
  const now = (): Spec => {
    const { wide, phone: small } = window.shapes[name]
    const { across, spec } = (phone.matches && small) || wide
    return { ...spec, unit: (spec.unit * thing.offsetWidth) / across, detail: Math.min(devicePixelRatio, 2) }
  }
  const shown = show(canvas, words, now())
  new ResizeObserver(() => shown.update(now(), words)).observe(thing)

  // The engine follows these marks, to change its color and to be pushed in.
  const mark = (key: string, on: boolean) => (on ? (thing.dataset[key] = '') : delete thing.dataset[key])
  thing.addEventListener('pointerdown', () => mark('press', true))
  thing.addEventListener('pointerenter', (event) => mark('over', event.pointerType !== 'touch'))
  for (const end of ['pointerup', 'pointercancel', 'pointerleave']) thing.addEventListener(end, () => mark('press', false))
  thing.addEventListener('pointerleave', () => mark('over', false))
}

if (can3D()) for (const name of Object.keys(window.shapes)) start(name)
