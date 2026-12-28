import { still } from './scene'
import { MARK } from './shapes'

const RING = 'M58 9C30 4 7 24 7 51 8 78 30 95 54 93 79 91 95 71 92 46 89 24 70 8 44 12'

/** A line is drawn around the logo, then the blue screen shrinks into the logo's tile. */
export async function playOpening(tile: Element) {
  const cover = document.querySelector<HTMLElement>('#intro')
  if (!cover) return
  const skip = still || scrollY > 50 || document.documentElement.classList.contains('no-opening')
  if (!skip) {
    try {
      await play(cover, tile)
    } catch {
      // Without the animation the page simply appears.
    }
  }
  cover.remove()
}

async function play(cover: HTMLElement, tile: Element) {
  cover.style.animation = 'none' // it no longer needs to leave by itself
  const size = Math.min(190, innerWidth * 0.4)
  cover.innerHTML =
    `<div style="width:${size}px;height:${size}px;margin:${-size / 2}px">${MARK}</div>` +
    `<svg viewBox="0 0 100 100" width="${size * 2}" height="${size * 2}" style="margin:${-size}px"><path class="o" pathLength="1" d="${RING}"/></svg>`
  const [mark, ring] = cover.children

  mark.animate(
    [
      { transform: 'scale(.5) rotate(-20deg)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    {
      duration: 450,
      easing: 'cubic-bezier(.2,1.5,.4,1)',
      fill: 'both',
    },
  )
  await ring.firstElementChild!.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
    duration: 850,
    delay: 180,
    easing: 'cubic-bezier(.6,0,.3,1)',
    fill: 'forwards',
  }).finished

  const to = tile.getBoundingClientRect()
  const shrink = { duration: 850, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' } as const
  const x = to.left + to.width / 2 - innerWidth / 2
  const y = to.top + to.height / 2 - innerHeight / 2
  ring.animate(
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'scale(1.5)' },
    ],
    {
      duration: 300,
      fill: 'forwards',
    },
  )
  mark.animate([{ transform: 'none' }, { transform: `translate(${x}px,${y}px) scale(${to.width / size})` }], shrink)
  const edges = `${to.top}px ${innerWidth - to.right}px ${innerHeight - to.bottom}px ${to.left}px`
  await cover.animate([{ clipPath: 'inset(0)' }, { clipPath: `inset(${edges})` }], shrink).finished
}
