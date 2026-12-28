import { clamp, ease, mix } from '../motion'
import { find, still, type Scene } from '../scene'

const root = find('.slab')

/** The picture of the app tips up towards you as it comes in. */
function draw() {
  const t = still ? 1 : ease(clamp((innerHeight - root.getBoundingClientRect().top) / (innerHeight * 0.75)))
  root.style.transform = `perspective(1400px) rotateX(${(1 - t) * 26}deg) scale(${mix(0.72, 1, t)})`
}

export const app: Scene = { root, draw }
