import { clamp } from '../motion'
import { find, isPaused, still, type Scene } from '../scene'
import { OUTLINES } from '../shapes'

const root = find('#cards')
const stack = [...root.children] as HTMLElement[]
let stops: number[] = [] // where each card sticks, from the top of the screen
let heights: number[] = []
// A dark sheet over each card: fading it in darkens the card as a filter would, but only the graphics card has
// to do it, while a filter paints the whole card again on every frame of a scroll.
const shades = stack.map((card) => {
  const shade = document.createElement('i')
  shade.className = 'shade'
  shade.ariaHidden = 'true'
  card.append(shade)
  return shade
})

const shape = OUTLINES[0]
const flat = (fill: string, more = '') => `<path d="${shape}" fill="${fill}" ${more}/>`
const glow = (width: number, color: string, opacity: number) =>
  `<path d="${shape}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}"/>`
const DARK = '#1c0f1d'
const LOOKS: [drawing: string, words: string][] = [
  [flat('#0f2ef1'), '#fff'],
  [
    flat('#07156f', 'transform="translate(0 15)"') +
      flat('#0f2ef1') +
      '<ellipse cx="150" cy="36" rx="96" ry="15" fill="url(#shine)" opacity=".8"/>',
    '#fff',
  ],
  [glow(20, '#0f2ef1', 0.12) + glow(13, '#0f2ef1', 0.2) + glow(8, '#0f2ef1', 0.45) + glow(3.5, '#fff', 1), DARK],
  [
    '<circle cx="236" cy="104" r="30" fill="#ffc23d"/><circle cx="82" cy="24" r="22" fill="#ff8fb0"/>' +
      flat('url(#glass)', 'stroke="#fff" stroke-opacity=".9" stroke-width="2"'),
    DARK,
  ],
  [flat('url(#metal)', 'stroke="#fff" stroke-width="2"'), DARK],
  [
    flat('#07156f', 'opacity=".45" transform="translate(7 9)"') +
      flat('#fff', 'opacity=".35" transform="translate(-4 -5)"') +
      flat('#4d68ff'),
    '#fff',
  ],
]
let turn = 0
function nextLook() {
  const [drawing, words] = LOOKS[turn++ % LOOKS.length]
  find('#look').innerHTML =
    `${drawing}<text x="156" y="76" text-anchor="middle" font-weight="600" font-size="27" fill="${words}">Shop now</text>`
}
nextLook()
const onScreen = () => {
  const { top, bottom } = root.getBoundingClientRect()
  return !isPaused() && !document.hidden && bottom > 0 && top < innerHeight
}
if (!still) setInterval(() => onScreen() && nextLook(), 2600)

function layout() {
  stops = stack.map((card) => parseFloat(getComputedStyle(card).top))
  heights = stack.map((card) => card.offsetHeight)
}

/** A card shrinks and darkens a little while the next one slides over it. */
function draw() {
  if (still) return
  stack.slice(0, -1).forEach((card, i) => {
    const gap = stack[i + 1].getBoundingClientRect().top - stops[i + 1]
    const covered = clamp(1 - gap / (heights[i] || card.offsetHeight))
    card.style.transform = `scale(${1 - covered * 0.022 * (stack.length - i)})`
    shades[i].style.opacity = covered > 0.02 ? `${covered * 0.14}` : '0'
  })
}

export const cards: Scene = { root, layout, draw }
