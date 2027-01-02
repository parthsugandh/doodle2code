import { BRIGHT, COLOR, SHAPES } from './shapes'
import { ARRIVING, FULL, layTiles, TILE } from './tiles'

const GROW = 340 // ms for one tile
const SPREAD = 260 // ms from the first tile to the last

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

type Tile = { box: HTMLElement; wait: number }

let hanging = false

/** `wait` says when each tile moves, going by how far it is from a spot. */
function timed(curtain: HTMLElement, x: number, y: number): Tile[] {
  const furthest = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  return [...curtain.children].map((child) => {
    const box = child as HTMLElement
    const side = parseFloat(box.style.width)
    const away = Math.hypot(parseFloat(box.style.left) + side / 2 - x, parseFloat(box.style.top) + side / 2 - y) / furthest
    return { box, wait: away * SPREAD }
  })
}

/** Fills the screen with tiles, all still too small to see, and lets the browser draw them once before they move. */
async function hang(x: number, y: number, start = 'scale(0)'): Promise<{ curtain: HTMLElement; tiles: Tile[] }> {
  const curtain = layTiles(BRIGHT, COLOR.ink, Object.values(SHAPES), TILE, start)
  document.body.append(curtain)
  const tiles = timed(curtain, x, y)
  await nextFrame()
  await nextFrame()
  return { curtain, tiles }
}

const all = (animations: Animation[]) => Promise.all(animations.map((a) => a.finished))
const nextFrame = () => new Promise(requestAnimationFrame)
/** Until the browser has a moment: the app's first drawing is done, so the tiles don't stutter as they go. */
const quiet = () =>
  new Promise<void>((done) => ('requestIdleCallback' in window ? requestIdleCallback(() => done(), { timeout: 250 }) : setTimeout(done, 90)))

const grow = (tiles: Tile[]) =>
  all(
    tiles.map(({ box, wait }) =>
      box.animate([{ transform: 'scale(0)' }, { transform: FULL }], {
        duration: GROW,
        delay: wait,
        easing: 'cubic-bezier(.2,.9,.3,1)',
        fill: 'both',
      }),
    ),
  )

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
  let changed = false
  const { curtain, tiles } = await hang(x, y)
  try {
    await grow(tiles)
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

/** The drawing app opens behind the tiles, which stay while it loads. */
let waiting: Promise<{ curtain: HTMLElement; tiles: Tile[] }> | null = null

export function hangCurtain() {
  const root = document.documentElement
  if (hanging || waiting || !root.classList.contains('opening')) return
  // Coming from the home page, the tiles were already laid as the page loaded, just as the home page left them.
  const early = document.querySelector<HTMLElement>('.curtain[data-early]')
  forget()
  if (!early && calm()) return
  hanging = true
  root.classList.remove('opening')
  const [x, y] = [innerWidth / 2, innerHeight / 2]
  // Otherwise they grow in from the middle.
  waiting = early ? Promise.resolve({ curtain: early, tiles: timed(early, x, y) }) : hang(x, y).then(async (up) => (await grow(up.tiles), up))
}

/** Once the app is ready, the tiles turn and shrink away from the middle, and show it. */
export async function openCurtain() {
  const root = document.documentElement
  if (!waiting) hangCurtain()
  const now = waiting
  waiting = null
  root.classList.remove('opening')
  if (!now) return
  const { curtain, tiles } = await now
  await fallAway(curtain, tiles)
}

/** The tiles turn and shrink away, one after the other from where they began, and show the page under them. */
async function fallAway(curtain: HTMLElement, tiles: Tile[]) {
  try {
    await quiet()
    await nextFrame()
    await all(
      tiles.map(({ box, wait }, i) =>
        box.animate([{ transform: FULL, opacity: 1 }, { transform: `scale(0) rotate(${i % 2 ? 50 : -50}deg)`, opacity: 0.4 }], {
          duration: 520,
          delay: wait * 2,
          easing: 'cubic-bezier(.55,0,.75,.35)',
          fill: 'both',
        }),
      ),
    )
  } finally {
    curtain.remove()
    hanging = false
  }
}

/**
 * Back on the home page from the drawing app: the tiles the drawing app left were laid again with the page's first
 * frame, and once the page is ready they fall away, starting from its logo, where you tapped.
 */
export async function revealHome(from: Element | null) {
  const early = document.querySelector<HTMLElement>('.curtain[data-early]')
  forget()
  if (!early) return
  hanging = true
  const spot = from?.getBoundingClientRect()
  const [x, y] = spot ? [spot.left + spot.width / 2, spot.top + spot.height / 2] : [innerWidth / 2, innerHeight / 2]
  await fallAway(early, timed(early, x, y))
}

function forget() {
  try {
    sessionStorage.removeItem(ARRIVING)
  } catch {
    // Storage is turned off.
  }
}

/** On the way to another page: the tiles grow from your tap until they cover the screen, and then it goes. */
export async function leaveThroughCurtain(x: number, y: number, to: string, handOff = false, ready: Promise<boolean> = Promise.resolve(true)) {
  if (hanging || calm()) return (await ready) && location.assign(to)
  hanging = true
  const { curtain, tiles } = await hang(x, y)
  // Coming back with the back button can show this same page again, so the tiles go away then.
  addEventListener(
    'pageshow',
    () => {
      curtain.remove()
      hanging = false
    },
    { once: true },
  )
  // The tiles start at once, and anything that has to happen first, like saving, happens while they grow.
  const [, go] = await Promise.all([grow(tiles).catch(() => {}), ready.catch(() => false)])
  if (!go) return fallAway(curtain, tiles) // staying: the page shows again
  // The next page lays the same tiles as it loads, and takes them away once it is ready.
  if (handOff)
    try {
      sessionStorage.setItem(ARRIVING, String(Date.now()))
    } catch {
      // Storage is turned off: the next page simply appears.
    }
  location.assign(to)
}

/** On the way to the drawing app: the mosaic tiles grow from your tap, and the drawing page opens behind the same tiles. */
export function swallowInto(link: HTMLAnchorElement) {
  link.addEventListener('click', (event) => {
    if (calm() || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    const box = link.getBoundingClientRect()
    // Pressed with a keyboard, a click has no place of its own.
    const x = event.clientX || box.left + box.width / 2
    const y = event.clientY || box.top + box.height / 2
    void leaveThroughCurtain(x, y, link.href, true)
  })
}
