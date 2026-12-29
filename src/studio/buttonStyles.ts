import { lighter } from '../draw/color'
import { createShape, type ReadyShape } from './readyShapes'
import type { Look, Thing } from './things'
import type { Point } from '../shape/geometry'

type ButtonStyle = {
  name: string
  words: string
  ready: ReadyShape
  width: number
  height: number
  look?: Look
  /** Without a fill, the look decides, or you see through it. */
  fill: (color: string) => string | null
}

const full = (color: string) => color
const none = () => null

/** Buttons to pick from. They all take the color you choose. */
export const BUTTON_STYLES: ButtonStyle[] = [
  { name: 'Pill', words: 'Get started', ready: 'pill', width: 220, height: 72, fill: full },
  { name: 'Rounded', words: 'Learn more', ready: 'rounded', width: 220, height: 78, fill: full },
  { name: 'Rectangle', words: 'Contact us', ready: 'rectangle', width: 220, height: 72, fill: full },
  { name: 'Outline', words: 'Read more', ready: 'pill', width: 220, height: 72, fill: none },
  { name: 'Outlined box', words: 'See all', ready: 'rectangle', width: 200, height: 72, fill: none },
  { name: 'Pale', words: 'Try it', ready: 'rounded', width: 200, height: 78, fill: (color) => lighter(color, 0.82) },
  { name: 'Glass', words: 'Explore', ready: 'pill', width: 220, height: 76, look: 'glass', fill: full },
  { name: 'Soft', words: 'Sign up', ready: 'pill', width: 220, height: 76, look: 'soft', fill: none },
  { name: 'Puffy', words: 'Join now', ready: 'pill', width: 220, height: 80, look: 'puffy', fill: full },
  { name: 'Metal', words: 'Order', ready: 'rounded', width: 200, height: 76, look: 'metal', fill: none },
  { name: 'Neon', words: 'Play', ready: 'pill', width: 200, height: 76, look: 'neon', fill: none },
  { name: 'Round', words: 'Go', ready: 'circle', width: 120, height: 120, fill: full },
]

export function createButton(style: ButtonStyle, color: string, slide: string, spot: Point): Thing {
  const face = style.fill(color)
  // Its edge has the color of its face, or it would show around it.
  return createShape({ ...style, use: 'button', color: face ?? color, fill: face }, slide, spot)
}
