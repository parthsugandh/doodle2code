import { clamp } from '../motion'
import { find, still } from '../scene'
import { COLOR, OUTLINES, SHAPES, type ShapeName } from '../shapes'

const { blue, sun, rose, mint, sky, ink, white } = COLOR
const FIRST = 1 // start on the second, so there is one to see on each side

type Poster = {
  back: string
  words: string
  title: [string, string]
  art: string
  button: string
  fill: string
  label: string
}

const at = (shape: ShapeName, x: number, y: number, size: number, color: string, turn = 0) =>
  `<path d="${SHAPES[shape]}" fill="${color}" transform="translate(${x} ${y}) scale(${size / 100}) rotate(${turn} 50 50)"/>`

// Made-up websites, drawn with the same shapes.
const POSTERS: Poster[] = [
  {
    back: sun,
    words: ink,
    title: ['The corner', 'bakery'],
    button: 'Order',
    fill: ink,
    label: white,
    art:
      at('arch', 40, 170, 180, white) +
      at('arch', 150, 220, 130, rose) +
      at('circle', 236, 150, 62, ink) +
      at('leaf', 60, 210, 60, sun) +
      at('leaf', 110, 210, 60, sun) +
      at('leaf', 160, 260, 56, white, 90),
  },
  {
    back: ink,
    words: white,
    title: ['Loud on', 'Friday'],
    button: 'Tickets',
    fill: rose,
    label: ink,
    art:
      at('star', 40, 140, 230, rose) +
      at('circle', 118, 218, 74, ink) +
      at('star', 226, 270, 90, sun) +
      at('star', 236, 130, 50, sky),
  },
  {
    back: sky,
    words: ink,
    title: ['Photos', 'by me'],
    button: 'See work',
    fill: blue,
    label: white,
    art:
      at('square', 30, 150, 150, white) +
      at('square', 150, 210, 160, blue) +
      at('circle', 180, 236, 98, sun) +
      at('slope', 40, 196, 96, mint) +
      at('circle', 110, 168, 40, rose),
  },
  {
    back: mint,
    words: ink,
    title: ['Plants for', 'small flats'],
    button: 'Shop',
    fill: ink,
    label: white,
    art:
      at('quarter', 98, 268, 130, ink, 45) +
      at('leaf', 150, 150, 120, blue) +
      at('leaf', 66, 160, 110, white, 270) +
      at('flower', 208, 120, 76, rose) +
      at('circle', 236, 148, 20, sun),
  },
  {
    back: rose,
    words: ink,
    title: ['Six years', 'old party'],
    button: 'Coming!',
    fill: white,
    label: ink,
    art:
      at('circle', 40, 150, 96, blue) +
      at('circle', 130, 190, 110, white) +
      at('circle', 226, 142, 88, sun) +
      `<path d="M88 246c4 30-8 46 40 74M185 300c2 12-4 20-14 30M270 230c0 40-20 60-60 90" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>` +
      at('star', 150, 306, 60, ink),
  },
  {
    back: blue,
    words: white,
    title: ['Sunday', 'league'],
    button: 'Join in',
    fill: sun,
    label: ink,
    art:
      at('circle', 70, 150, 200, white) +
      at('star', 130, 210, 80, ink) +
      at('slope', 236, 300, 90, sun, 180) +
      at('quarter', 26, 290, 70, rose, 270),
  },
]

const rail = find('#posters')
rail.innerHTML = POSTERS.map(({ back, words, title, art, button, fill, label }, i) => {
  const lines = title.map(
    (line, n) =>
      `<text x="26" y="${64 + n * 44}" font-weight="500" font-size="46" letter-spacing="-2" fill="${words}">${line}</text>`,
  )
  return `<li><svg viewBox="0 0 340 440" role="img" aria-label="${title.join(' ')}"><rect width="340" height="440" fill="${back}"/>${art}${lines.join('')}<path d="${OUTLINES[i % OUTLINES.length]}" fill="${fill}" transform="translate(16 366) scale(.42)"/><text x="82" y="400" text-anchor="middle" font-weight="600" font-size="16" fill="${label}">${button}</text></svg></li>`
}).join('')

const posters = [...rail.children] as HTMLElement[]
let chosen = FIRST
let placed = false

const middle = (poster: HTMLElement) => poster.offsetLeft + poster.offsetWidth / 2
const goTo = (i: number, smooth: boolean) =>
  rail.scrollTo({
    left: middle(posters[clamp(i, 0, posters.length - 1)]) - rail.clientWidth / 2,
    behavior: smooth ? 'smooth' : 'instant',
  })

/** The one in the middle stands up straight; the others lean away. */
function show() {
  const centre = rail.scrollLeft + rail.clientWidth / 2
  const away = posters.map((poster) => (middle(poster) - centre) / poster.offsetWidth)
  chosen = away.reduce((best, d, i) => (Math.abs(d) < Math.abs(away[best]) ? i : best), 0)
  find('#count').textContent = `${chosen + 1} of ${posters.length}`
  if (still) return
  posters.forEach((poster, i) => {
    const d = clamp(away[i], -2, 2)
    ;(poster.firstElementChild as SVGElement).style.transform =
      `rotate(${d * 4}deg) scale(${1 - Math.min(1, Math.abs(d)) * 0.1})`
  })
}
rail.addEventListener('scroll', () => requestAnimationFrame(show), { passive: true })
document.querySelectorAll<HTMLButtonElement>('.turns button').forEach((button, i) => {
  button.onclick = () => goTo(chosen + (i ? 1 : -1), !still)
})

export function layOutIdeas() {
  goTo(placed ? chosen : FIRST, false)
  placed = true
  show()
}
