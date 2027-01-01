import { arrive } from '../../motion/arrive.js'
import { clamp } from '../motion'
import { find, still, through, type Scene } from '../scene'

const root = find('#scribble')
const line = find<SVGPathElement>('#scribble path')
const title = find('#scribble h2')

let wasCovered = false

/** A thick blue line scribbles the screen full, then the title appears on it. */
function draw() {
  const p = still ? 1 : through(root)
  line.style.strokeDashoffset = `${1.02 * (1 - clamp(p / 0.72))}`
  const covered = p > 0.52
  title.style.opacity = covered ? '1' : '0'
  if (covered && !wasCovered && !still) arrive(title, 'rise')
  wasCovered = covered
}

export const scribble: Scene = { root, draw }
