import { chance, pickBy } from './chance'
import { BRIGHT, COLOR, SHAPE_NAMES, SHAPES } from './shapes'

const TILE = 118 // px, about
const GROW = 300 // ms for one tile
const SPREAD = 230 // ms from the first tile to the last
const FULL = 'scale(1.02)' // a little too big, so no gaps show between them

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

type Tile = { box: HTMLElement; face: Element; color: string; wait: number }

let hanging = false

/** Fills the screen with tiles. `wait` says when each one moves, going by how far it is from a spot. */
function hang(x: number, y: number): { curtain: HTMLElement; tiles: Tile[] } {
  const curtain = document.createElement('div')
  curtain.className = 'curtain'
  curtain.ariaHidden = 'true'
  // Never in the way of a tap, not even while it moves.
  curtain.style.cssText = 'position:fixed;inset:0;z-index:50;overflow:hidden;pointer-events:none'
  const columns = Math.max(4, Math.round(innerWidth / TILE))
  const side = innerWidth / columns
  const rows = Math.ceil(innerHeight / side)
  const furthest = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const tiles = Array.from({ length: columns * rows }, (_, i): Tile => {
    const [left, top] = [(i % columns) * side, Math.floor(i / columns) * side]
    const color = pickBy(BRIGHT, i)
    const front = pickBy([...BRIGHT, COLOR.ink].filter((c) => c !== color), i + 500)
    const box = document.createElement('div')
    box.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${side}px;height:${side}px;background:${color}`
    const turn = Math.floor(chance(i + 900) * 4) * 90
    box.innerHTML = `<svg viewBox="0 0 100 100" style="display:block"><path d="${SHAPES[pickBy(SHAPE_NAMES, i + 200)]}" fill="${front}" transform="rotate(${turn} 50 50)"/></svg>`
    curtain.append(box)
    const away = Math.hypot(left + side / 2 - x, top + side / 2 - y) / furthest
    return { box, face: box.firstElementChild!, color, wait: away * SPREAD }
  })
  document.body.append(curtain)
  return { curtain, tiles }
}

const all = (animations: Animation[]) => Promise.all(animations.map((a) => a.finished))
const nextFrame = () => new Promise(requestAnimationFrame)

function drop(tiles: Tile[]) {
  return all(
    tiles.map(({ box, wait }, i) =>
      box.animate([{ transform: FULL }, { transform: `scale(0) rotate(${i % 2 ? 50 : -50}deg)` }], {
        duration: GROW,
        delay: wait,
        easing: 'cubic-bezier(.6,0,.8,.4)',
        fill: 'both',
      }),
    ),
  )
}

/** Tiles grow over the screen from a spot, `change` happens behind them, and they shrink away again. */
export async function throughCurtain(x: number, y: number, change: () => void) {
  // A tap always counts, also while the last tiles are still falling.
  if (hanging || calm()) return change()
  hanging = true
  const { curtain, tiles } = hang(x, y)
  let changed = false
  try {
    await all(
      tiles.map(({ box, wait }) =>
        box.animate([{ transform: 'scale(0)' }, { transform: FULL }], {
          duration: GROW,
          delay: wait,
          easing: 'cubic-bezier(.2,.9,.3,1)',
          fill: 'both',
        }),
      ),
    )
    changed = true
    change()
    // Let the browser draw what is behind it first, so that nothing stutters.
    await nextFrame()
    await nextFrame()
    await drop(tiles)
  } finally {
    if (!changed) change()
    curtain.remove()
    hanging = false
  }
}

/** The drawing app starts blue. As soon as it can, the blue breaks into colored tiles, which stay while it loads. */
let waiting: { curtain: HTMLElement; tiles: Tile[]; colored: Promise<unknown> } | null = null

export function hangCurtain() {
  const root = document.documentElement
  if (hanging || waiting || calm() || !root.classList.contains('opening')) return
  hanging = true
  const { curtain, tiles } = hang(innerWidth / 2, innerHeight / 2)
  // Coming from the home page, the same tiles already cover the screen, so they simply stay.
  let arriving = false
  try {
    arriving = Date.now() - Number(sessionStorage.getItem(ARRIVING) ?? 0) < 8000
    sessionStorage.removeItem(ARRIVING)
  } catch {
    // Storage is turned off: the tiles grow in.
  }
  for (const { box } of tiles) box.style.transform = FULL
  // Otherwise they grow in a slow ripple from the middle, each shape springing up after its tile.
  const grow = { duration: 520, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' } as const
  const spring = { duration: 700, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' } as const
  const colored = arriving
    ? Promise.resolve()
    : all(
        tiles.flatMap(({ box, face, wait }) => [
          box.animate([{ transform: 'scale(0)' }, { transform: FULL }], { ...grow, delay: wait * 2.2 }),
          face.animate([{ transform: 'scale(0) rotate(-70deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { ...spring, delay: wait * 2.2 + 120 }),
        ]),
      ).catch(() => {})
  root.classList.remove('opening')
  waiting = { curtain, tiles, colored }
}

/** Once the app is ready, the tiles fall away and show it. */
export async function openCurtain() {
  const root = document.documentElement
  if (!waiting) hangCurtain()
  const now = waiting
  waiting = null
  if (!now) return root.classList.remove('opening')
  try {
    await now.colored
    await nextFrame()
    // The same ripple, the other way: the tiles turn and shrink away from the middle, and the app comes through.
    await all(
      now.tiles.map(({ box, wait }, i) =>
        box.animate([{ transform: FULL, opacity: 1 }, { transform: `scale(0) rotate(${i % 2 ? 50 : -50}deg)`, opacity: 0.4 }], {
          duration: 520,
          delay: wait * 2.2,
          easing: 'cubic-bezier(.55,0,.75,.35)',
          fill: 'both',
        }),
      ),
    )
  } finally {
    root.classList.remove('opening')
    now.curtain.remove()
    hanging = false
  }
}

/** On the way to another page: the tiles grow from your tap until they cover the screen, and then it goes. */
export async function leaveThroughCurtain(x: number, y: number, to: string) {
  if (hanging || calm()) return location.assign(to)
  hanging = true
  const { curtain, tiles } = hang(x, y)
  // Coming back with the back button can show this same page again, so the tiles go away then.
  addEventListener(
    'pageshow',
    () => {
      curtain.remove()
      hanging = false
    },
    { once: true },
  )
  try {
    await all(
      tiles.map(({ box, face, wait }) => {
        face.animate([{ transform: 'scale(0) rotate(-60deg)' }, { transform: 'none' }], { duration: GROW, delay: wait, fill: 'backwards' })
        return box.animate([{ transform: 'scale(0)' }, { transform: FULL }], {
          duration: GROW,
          delay: wait,
          easing: 'cubic-bezier(.2,.9,.3,1)',
          fill: 'both',
        })
      }),
    )
  } finally {
    location.assign(to)
  }
}

const ARRIVING = 'doodle2code.tiles' // the tiles are up: the next page takes them over just as they are

/** On the way to the drawing app: the mosaic tiles grow from your tap, and the drawing page opens behind the same tiles. */
export function swallowInto(link: HTMLAnchorElement) {
  link.addEventListener('click', (event) => {
    if (calm() || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    const box = link.getBoundingClientRect()
    // Pressed with a keyboard, a click has no place of its own.
    const x = event.clientX || box.left + box.width / 2
    const y = event.clientY || box.top + box.height / 2
    try {
      sessionStorage.setItem(ARRIVING, String(Date.now()))
    } catch {
      // Storage is turned off: the drawing page grows its own tiles then.
    }
    void leaveThroughCurtain(x, y, link.href)
  })
}
