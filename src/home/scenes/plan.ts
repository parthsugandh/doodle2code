import { find, through, type Scene } from '../scene'

const STEP = 17 // degrees between two cards
const RADIUS = 1500 // the cards turn around a point far below them; the same number is in home.css
const TICKS_BELOW = 128 // from the top of a card to the row of ticks
const TICK_GAP = 0.6 // degrees

const root = find('#plan')
const wheel = find('#wheel')
const ticks = find<SVGElement>('#ticks')
const stops = [...wheel.children] as HTMLElement[]
const last = (stops.length - 1) * STEP
const EDGE = 40 // degrees of ticks before the first card and after the last

function layout() {
  const x = ticks.clientWidth / 2
  const top = wheel.offsetTop + TICKS_BELOW
  const count = Math.ceil((last + 2 * EDGE) / TICK_GAP)
  const marks = Array.from(
    { length: count },
    (_, i) => `<path d="M0 0v13" transform="rotate(${i * TICK_GAP - EDGE} 0 ${RADIUS - TICKS_BELOW})"/>`,
  )
  ticks.innerHTML = `<g transform="translate(${x} ${top})"><g stroke="currentColor" stroke-width="2">${marks.join('')}</g></g>`
}

function draw() {
  const turned = through(root) * last
  stops.forEach((stop, i) => {
    stop.style.transform = `rotate(${i * STEP - turned}deg)`
  })
  ticks.firstElementChild?.firstElementChild?.setAttribute('transform', `rotate(${-turned} 0 ${RADIUS - TICKS_BELOW})`)
}

export const plan: Scene = { root, layout, draw }
