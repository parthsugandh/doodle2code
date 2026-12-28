import { find } from '../scene'
import { SHAPES, type ShapeName } from '../shapes'

const TILTS = [-7, 5, -4, 8]

/** The tool tiles: each gets its shape, which turns over when you touch it. */
export function setUpTools() {
  const list = find('#tool-list')
  ;[...list.children].forEach((item, i) => {
    const li = item as HTMLElement
    li.style.setProperty('--i', `${i % 4}`)
    li.style.setProperty('--r', `${TILTS[i % 4]}deg`)
    const button = li.querySelector('button')!
    const shape = SHAPES[button.dataset.shape as ShapeName]
    button.insertAdjacentHTML(
      'beforeend',
      `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${shape}" fill="currentColor"/></svg>`,
    )
    button.onclick = () => button.classList.toggle('go')
    button.onpointerenter = (e) => {
      if (e.pointerType !== 'touch') button.classList.add('go')
    }
    button.onpointerleave = (e) => {
      if (e.pointerType !== 'touch') button.classList.remove('go')
    }
  })
}
