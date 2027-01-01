import { clamp, ease, mix, overshoot, tileShape, type Point } from '../motion'
import { arrive } from '../../motion/arrive.js'
import { find, isPaused, pick, still, through, type Scene } from '../scene'
import { BRIGHT, COLOR, MARK, SHAPE_NAMES, SHAPES } from '../shapes'

const COUNT = 33
const LOGO = 16 // the tile with the logo
const WORDS = ['buttons', 'icons', 'pages', 'logos', 'links', 'website']
const TOP = 26 // from the top of the scene to the mosaic
const GROW = 520 // milliseconds for one tile to grow
const TAP = 12 // a shorter line than this is a tap

type Spot = { x: number; y: number; scale: number; leaves?: boolean }
type Tile = {
  box: HTMLButtonElement
  face: HTMLSpanElement
  wait: number
  delay: number
  from: Spot
  to: Spot
  hidden: boolean
}

const stage = find('#stage')
const holder = find('#tiles')
const page = find('#page')
const guides = find('#guides')
const live = find<SVGElement>('#live')
const hint = find('#hint')
const done = find('#done')

let size = 0
let born = 0 // when the tiles started to grow
let part = 0 // how far the mosaic has turned into a website

const nowhere: Spot = { x: 0, y: 0, scale: 1 }
const tiles = Array.from({ length: COUNT }, (_, i): Tile => {
  const box = document.createElement('button')
  const face = document.createElement('span')
  box.type = 'button'
  box.className = 'tile'
  box.tabIndex = -1
  box.append(face)
  holder.append(box)
  const tile = {
    box,
    face,
    wait: (i % 11) * 0.012 + Math.random() * 0.16,
    delay: 0,
    from: nowhere,
    to: nowhere,
    hidden: false,
  }
  if (i === LOGO) {
    box.ariaLabel = 'doodle2code'
    face.style.background = COLOR.blue
    face.innerHTML = MARK
  } else {
    box.ariaLabel = 'Change this tile'
    paint(tile)
  }
  return tile
})

export const logoTile = tiles[LOGO].box

function paint(tile: Tile, drawn?: string) {
  const back = Math.random() < 0.42 ? pick(BRIGHT) : ''
  const front = pick([...BRIGHT, COLOR.ink].filter((color) => color !== back))
  const turn = drawn ? 0 : pick([0, 90, 180, 270])
  tile.face.style.background = back
  tile.face.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${drawn ?? SHAPES[pick(SHAPE_NAMES)]}" fill="${front}" transform="rotate(${turn} 50 50)"/></svg>`
}

function change(tile: Tile, drawn?: string) {
  if (tile.box === logoTile) return
  paint(tile, drawn)
  tile.box.classList.remove('pop')
  void tile.box.offsetWidth // makes the browser notice, so the pop plays again
  tile.box.classList.add('pop')
}

function layout() {
  const W = holder.clientWidth
  const H = holder.clientHeight
  const columns = W < 760 ? 6 : H > W ? 7 : 11
  const rows = Math.floor(COUNT / columns)
  const side = Math.max(16, W * 0.04)
  size = Math.min((Math.min(W, 1240) - 2 * side) / columns, (H - 190) / rows)
  const left = (W - size * columns) / 2
  const right = left + size * columns
  const low = TOP + rows * size

  // The website they turn into, measured in sixteenths of its width.
  const wide = Math.min(W - 2 * side, 1040, (H - 210) / 0.64)
  const pageX = (W - wide) / 2
  const pageY = (H - wide * 0.64) / 2 + 42
  const u = wide / 16
  page.style.cssText = `left:${pageX}px;top:${pageY}px;width:${wide}px;height:${wide * 0.64}px;--u:${u}px`
  hint.style.top = `${low + 34}px`
  done.style.top = `${pageY - 40}px`

  tiles.forEach((tile, i) => {
    const column = i % columns
    const row = Math.floor(i / columns)
    tile.from = { x: left + column * size, y: TOP + row * size, scale: 1 }
    tile.delay = Math.hypot(column - (LOGO % columns), row - Math.floor(LOGO / columns)) * 95
    tile.hidden = i >= columns * rows
    const n = i > LOGO ? i - 1 : i
    const at = (x: number, y: number, tileSize: number): Spot => ({
      x: pageX + x * u,
      y: pageY + y * u,
      scale: (tileSize * u) / size,
    })
    if (i === LOGO) tile.to = at(0.7, 0.55, 1)
    else if (n < 12)
      tile.to = at(8.7 + (n % 4) * 1.65, 1.5 + Math.floor(n / 4) * 1.65, 1.65) // the picture
    else if (n < 24)
      tile.to = at(0.7 + Math.floor((n - 12) / 4) * 5.2 + ((n - 12) % 4) * 1.05, 8, 1.05) // three small rows
    else tile.to = { x: W * (n % 2 ? 1.1 : -0.2), y: H * ((n - 24) / 8), scale: 1, leaves: true }
    tile.box.style.width = tile.box.style.height = `${size}px`
  })

  const [across1, across2, down1, down2, ...labels] = guides.children as unknown as HTMLElement[]
  across1.style.top = `${TOP}px`
  across2.style.top = `${low}px`
  down1.style.left = `${left}px`
  down2.style.left = `${right}px`
  labels.forEach((label, i) => {
    label.style.cssText = `${i % 2 ? `right:${W - right}` : `left:${left}`}px;top:${i < 2 ? TOP - 22 : low + 9}px`
  })
}

function draw(now: number) {
  part = through(stage)
  for (const [i, tile] of tiles.entries()) {
    const { from, to } = tile
    const e = ease(clamp((part * 1.3 - tile.wait - 0.06) / 0.7))
    // They grow out of the logo, one ring after the other.
    const grown = still || i === LOGO ? 1 : born ? overshoot(clamp((now - born - tile.delay) / GROW)) : 0
    const inwards = ((1 - grown) * size) / 2
    const spin = Math.sin(e * Math.PI) * (i % 2 ? 40 : -40)
    const shown = tile.hidden ? 0 : to.leaves ? 1 - e : 1
    tile.box.style.transform = `translate(${mix(from.x, to.x, e) + inwards}px,${mix(from.y, to.y, e) + inwards}px) scale(${mix(1, to.scale, e) * grown}) rotate(${spin}deg)`
    tile.box.style.opacity = `${shown}`
    tile.box.style.visibility = shown ? '' : 'hidden'
  }
  guides.classList.toggle('in', born > 0 && part < 0.1)
  page.style.opacity = `${clamp((part - 0.5) * 4)}`
  hint.style.opacity = `${born ? Math.min(1 - clamp(part * 8), still ? 1 : clamp((now - born - 900) / 500)) : 0}`
  done.style.opacity = `${clamp((part - 0.78) * 7)}`
  return born > 0 && now - born < 1700
}

/** Called when the opening is over. */
export function startMosaic() {
  born = performance.now()
  const title = find('h1 > span:first-child')
  if (still) return
  arrive(title, 'rise')
  let turn = 0
  const nextWord = () => {
    const letters = [...WORDS[turn++ % WORDS.length]]
    find('#word').innerHTML = letters.map((letter, i) => `<b style="--i:${i}">${letter}</b>`).join('')
  }
  nextWord()
  const resting = () => !isPaused() && !document.hidden && scrollY < innerHeight && part < 0.05
  setInterval(() => resting() && nextWord(), 3400)
  setInterval(() => resting() && performance.now() - born > 2200 && change(pick(tiles)), 1500)
}

// Drawing on the mosaic. What you drew takes the place of the tile below it.
let line: Point[] | null = null
let lifted = 0

const place = (e: PointerEvent): Point => {
  const box = holder.getBoundingClientRect()
  return [e.clientX - box.left, e.clientY - box.top]
}

function lift() {
  const drawn = line
  line = null
  live.innerHTML = ''
  lifted = performance.now()
  if (!drawn) return
  const xs = drawn.map((p) => p[0])
  const ys = drawn.map((p) => p[1])
  const box = holder.getBoundingClientRect()
  const x = (Math.min(...xs) + Math.max(...xs)) / 2 + box.left
  const y = (Math.min(...ys) + Math.max(...ys)) / 2 + box.top
  const below = tiles.findLast((tile) => {
    const r = tile.box.getBoundingClientRect()
    return !tile.hidden && x > r.left && x < r.right && y > r.top && y < r.bottom
  })
  if (!below) return
  const tapped = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < TAP
  change(below, tapped ? undefined : tileShape(drawn))
  if (!tapped && below.box !== logoTile) hint.textContent = 'Nice. Yours is part of it now.'
}

// Safari only stops scrolling for the Pencil when its touches are cancelled.
const fromPencil = (e: TouchEvent) =>
  [...e.changedTouches].some((touch) => (touch as Touch & { touchType?: string }).touchType === 'stylus')
for (const type of ['touchstart', 'touchmove'] as const) {
  holder.addEventListener(
    type,
    (e) => {
      if (fromPencil(e) && e.cancelable) e.preventDefault()
    },
    { passive: false },
  )
}
holder.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') return
  line = [place(e)]
  holder.setPointerCapture(e.pointerId)
})
holder.addEventListener('pointermove', (e) => {
  if (!line) return
  line.push(place(e))
  live.innerHTML = `<polyline points="${line.join(' ')}" fill="none" stroke="${COLOR.ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`
})
holder.addEventListener('pointerup', (e) => {
  if (e.pointerType !== 'touch') lift()
})
holder.addEventListener('pointercancel', () => {
  line = null
  live.innerHTML = ''
})
holder.addEventListener('click', (e) => {
  if (performance.now() - lifted < 600) return // the click that follows a drawn line
  const tile = tiles.find(({ box }) => box.contains(e.target as Node))
  if (tile) change(tile)
})

export const mosaic: Scene = { root: stage, layout, draw }
