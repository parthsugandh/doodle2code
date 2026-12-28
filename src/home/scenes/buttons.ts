import { clamp } from '../motion'
import { find, risen, still, through, type Scene } from '../scene'
import { BRIGHT, COLOR, OUTLINES } from '../shapes'

const COUNT = 16
const WORDS = ['Shop now', 'Say hi', 'Play', 'Book', 'Our story', 'Menu', 'Go', 'Join us']

const root = find('#buttons')
const pin = find('#buttons .pin')
const wall = find('#pills')
const [before, after] = document.querySelectorAll<HTMLElement>('.swap h2')

wall.innerHTML = Array.from({ length: COUNT }, (_, i) => {
  const row = i >> 2
  const color = BRIGHT[(i * 3 + row) % BRIGHT.length]
  const words = (size: number, weight: number, fill: string, text: string) =>
    `<text x="156" y="79" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${fill}">${text}</text>`
  return `<div>
    <svg viewBox="0 0 312 138"><rect x="20" y="24" width="272" height="90" rx="45" fill="#3a3a3a"/>${words(30, 400, '#8c8c8c', 'Button')}</svg>
    <svg viewBox="0 0 312 138"><path d="${OUTLINES[(i * 7 + row) % OUTLINES.length]}" fill="${color}"/>${words(34, 600, color === COLOR.blue ? '#fff' : COLOR.ink, WORDS[i % WORDS.length])}</svg>
  </div>`
}).join('')
const pairs = [...wall.children].map((pair) => [...pair.children] as unknown as [SVGElement, SVGElement])

function draw() {
  // It arrives as a card and grows to fill the screen.
  const inset = still ? 0 : 1 - risen(root)
  pin.style.clipPath = inset ? `inset(0 ${inset * 16}% round ${inset * 60 + 8}px)` : ''

  const p = through(root)
  const turned = clamp((p - 0.3) * 5)
  before.style.cssText = `opacity:${clamp(1 - turned * 2)};transform:translateY(${-50 * turned}px)`
  after.style.cssText = `opacity:${clamp(turned * 2 - 1)};transform:translateY(${50 * (1 - turned)}px)`

  // Each button flips over at its own moment.
  pairs.forEach(([template, drawn], i) => {
    const t = clamp((p - 0.16 - ((i * 5) % COUNT) * 0.032) / 0.16)
    template.style.cssText = `opacity:${t < 0.5 ? 1 : 0};transform:scaleY(${Math.max(0.02, 1 - t * 2)})`
    drawn.style.cssText = `opacity:${t < 0.5 ? 0 : 1};transform:scaleY(${Math.max(0.02, t * 2 - 1)}) rotate(${(i % 2 ? 4 : -4) * t}deg)`
  })
}

export const buttons: Scene = { root, draw }
