import { clamp } from '../motion'
import { find, still, type Scene } from '../scene'
import { COLOR, SHAPE_NAMES, SHAPES } from '../shapes'

type Body = { el: SVGSVGElement; r: number; x: number; y: number; vx: number; vy: number; turn: number }

const FALL = 0.5
const PACE = 1000 / 48 // milliseconds for one step, so that it looks the same on fast and slow screens
const DRAG = 0.985
const TOUCH = 0.92 // the shapes are not round, so they may sit a little closer
const REACH = 46 // how close a finger pushes
const { blue, sun, rose, mint, ink, white } = COLOR
const COLORS = [blue, sun, rose, mint, ink, white]

const root = find('#pile')
const bodies: Body[] = []
let finger: [number, number] | null = null
let owed = 0 // milliseconds that have passed since the last step
let before = 0
let resting = 0 // steps in a row in which nothing moved

root.addEventListener('pointermove', (e) => {
  const box = root.getBoundingClientRect()
  finger = [e.clientX - box.left, e.clientY - box.top]
  resting = 0
})
for (const type of ['pointerleave', 'pointerup', 'pointercancel'] as const)
  root.addEventListener(type, () => {
    finger = null
  })

function pourIn() {
  const width = root.clientWidth
  const count = clamp(Math.round((width * root.clientHeight) / 11500), 10, 30)
  for (let i = 0; i < count; i++) {
    const r = 30 + Math.random() * 26
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    el.setAttribute('viewBox', '0 0 100 100')
    el.setAttribute('width', `${2 * r}`)
    el.setAttribute('height', `${2 * r}`)
    el.innerHTML = `<path d="${SHAPES[SHAPE_NAMES[i % SHAPE_NAMES.length]]}" fill="${COLORS[i % COLORS.length]}"/>`
    root.append(el)
    bodies.push({
      el,
      r,
      x: r + Math.random() * (width - 2 * r),
      y: -60 - i * 46,
      vx: Math.random() * 4 - 2,
      vy: 0,
      turn: 0,
    })
  }
}

/** One step: everything falls, gets pushed, and moves out of each other's way. */
function step() {
  const width = root.clientWidth
  const height = root.clientHeight
  const before = bodies.map(({ x, y }) => [x, y])
  for (const b of bodies) {
    b.vy = (b.vy + FALL) * DRAG
    b.vx *= DRAG
    if (finger) {
      const dx = b.x - finger[0]
      const dy = b.y - finger[1]
      const away = Math.hypot(dx, dy) || 1
      if (away < b.r + REACH) {
        b.vx += (dx / away) * 2.6
        b.vy += (dy / away) * 2.6
      }
    }
    b.x += b.vx
    b.y += b.vy
    b.turn += b.vx * 1.1
  }
  // Moving one pair apart can push another together, so go round a few times.
  for (let round = 0; round < 4; round++) {
    bodies.forEach((a, i) => {
      for (const b of bodies.slice(i + 1)) separate(a, b, round === 0)
    })
    for (const b of bodies) {
      if (b.x < b.r) [b.x, b.vx] = [b.r, Math.abs(b.vx) * 0.4]
      if (b.x > width - b.r) [b.x, b.vx] = [width - b.r, -Math.abs(b.vx) * 0.4]
      if (b.y > height - b.r) [b.y, b.vy, b.vx] = [height - b.r, -Math.abs(b.vy) * 0.3, b.vx * 0.9]
    }
  }
  const moved = Math.max(...bodies.map(({ x, y }, i) => Math.hypot(x - before[i][0], y - before[i][1])))
  resting = moved < 0.35 && !finger ? resting + 1 : 0
}

function separate(a: Body, b: Body, bounce: boolean) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const away = Math.hypot(dx, dy) || 1
  const overlap = (a.r + b.r) * TOUCH - away
  if (overlap <= 0) return
  const ux = dx / away
  const uy = dy / away
  a.x -= (ux * overlap) / 2
  a.y -= (uy * overlap) / 2
  b.x += (ux * overlap) / 2
  b.y += (uy * overlap) / 2
  const closing = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy
  if (!bounce || closing >= 0) return
  a.vx += closing * ux * 0.6
  a.vy += closing * uy * 0.6
  b.vx -= closing * ux * 0.6
  b.vy -= closing * uy * 0.6
}

function draw(now: number) {
  owed = Math.min(3 * PACE, owed + now - before) // after a break it goes on where it was
  before = now
  if (!bodies.length) {
    if (root.getBoundingClientRect().top > innerHeight * 0.7) return false
    pourIn()
    if (still) for (let i = 0; i < 500; i++) step()
  } else if (resting > 30 || (still && !finger)) return false
  for (; owed >= PACE; owed -= PACE) step()
  const ahead = owed / PACE // between two steps, so that it stays smooth
  for (const b of bodies) {
    const on = Math.hypot(b.vx, b.vy) > 1.5 ? ahead : 0 // what lies still stays still
    const [x, y] = [b.x - b.r + b.vx * on, b.y - b.r + b.vy * on]
    b.el.style.transform = `translate(${x}px,${y}px) rotate(${b.turn}deg)`
  }
  return !still
}

/** After turning the iPad the box has another size, so let them settle again. */
const layout = () => {
  resting = 0
}

export const pile: Scene = { root, layout, draw }
