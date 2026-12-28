import { clamp, ease, mix, overshoot } from '../motion'
import { find, isPaused, risen, still, through, type Scene } from '../scene'
import { COLOR, ICONS, MARK, SHAPES, type ShapeName } from '../shapes'

const TURN = 0.003 // how fast the shapes go round by themselves
const SLOWS = 0.965 // what is left of your spin after each frame
const LAST = 0.14 // how strong the unread words are

const { sun, rose, mint, sky, ink } = COLOR
const LOOK: [ShapeName, string][] = [
  ['square', sun],
  ['circle', rose],
  ['arch', mint],
  ['flower', sky],
  ['circle', ink],
  ['square', rose],
  ['flower', sun],
  ['arch', mint],
]

const root = find('#why')
const pin = find('#why .pin')
const orbit = find('#orbit')
const core = find('#orbit .core')
const note = find('#orbit .hand')
const text = find('#fill')

text.innerHTML = (text.textContent ?? '')
  .trim()
  .split(/\s+/)
  .map((word) => `<span>${word}</span>`)
  .join(' ')
const words = [...text.children] as HTMLElement[]
core.innerHTML = MARK

const moons = Object.values(ICONS).map((icon, i) => {
  const [shape, color] = LOOK[i]
  const moon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  moon.setAttribute('viewBox', '0 0 100 100')
  moon.setAttribute('class', 'moon')
  moon.innerHTML = `<path d="${SHAPES[shape]}" fill="${color}"/><path d="${icon}" transform="translate(33 35) scale(1.42)" fill="none" stroke="${color === ink ? '#fff' : ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  orbit.append(moon)
  return moon
})

let far = 0 // from the logo to the shapes
let angle = 0
let speed = 0
let held: number | null = null // the angle of the finger or Pencil that is turning them
let before = 0

const angleOf = (e: PointerEvent) => {
  const box = orbit.getBoundingClientRect()
  return Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2)
}
orbit.addEventListener('pointerdown', (e) => {
  held = angleOf(e)
  speed = 0
  orbit.setPointerCapture(e.pointerId)
})
orbit.addEventListener('pointermove', (e) => {
  if (held === null) return
  const now = angleOf(e)
  const step = Math.atan2(Math.sin(now - held), Math.cos(now - held)) // the short way round
  angle += step
  speed = mix(speed, step, 0.5)
  held = now
})
for (const type of ['pointerup', 'pointercancel'] as const)
  orbit.addEventListener(type, () => {
    held = null
  })

function layout() {
  const space = Math.min(orbit.clientHeight, orbit.clientWidth)
  far = space * 0.37
  core.style.width = core.style.height = `${space * 0.4}px`
  for (const moon of moons) moon.style.width = moon.style.height = `${space * 0.22}px`
}

function draw(now: number) {
  const p = through(root)
  const read = still ? 1 : clamp((p + 0.06) / 0.5)
  words.forEach((word, i) => word.style.setProperty('--o', `${clamp(read * (words.length + 5) - i, LAST, 1)}`))

  const frames = Math.min(3, (now - before) / 16.7)
  before = now
  if (held === null) {
    angle += (speed + (isPaused() ? 0 : TURN)) * frames
    speed *= SLOWS ** frames
  }
  const open = still ? 1 : clamp((p - 0.12) / 0.42)
  core.style.transform = `translate(-50%,-50%) scale(${0.5 + 0.5 * ease(still ? 1 : risen(root))})`
  moons.forEach((moon, i) => {
    const out = overshoot(clamp(open * 1.7 - i * 0.1), 1.2)
    const a = (i / moons.length) * Math.PI * 2 + angle - (1 - out) * 2.4
    moon.style.transform = `translate(-50%,-50%) translate(${Math.cos(a) * far * out}px,${Math.sin(a) * far * out}px) rotate(${Math.sin(a + i) * 14}deg) scale(${0.2 + 0.8 * out})`
  })
  note.style.opacity = `${clamp((open - 0.8) * 5)}`

  // It steps back while the dark panel covers it.
  const covered = still ? 0 : risen(find('#buttons'))
  pin.style.transform = covered ? `scale(${1 - covered * 0.08})` : ''
  pin.style.opacity = `${1 - covered * 0.8}`
  return !isPaused() || Math.abs(speed) > 0.0005
}

export const why: Scene = { root, layout, draw }
