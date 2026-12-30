import type { DrawnStroke } from '../draw/drawing'
import type { SolidShape } from './solids'

/** What can lie on a solid: small things such as sprinkles, and icing that runs down its sides. */
export type Topping = {
  bit?: Bit
  colors?: string[] // mixed; without them it has its usual ones
  amount?: number // 1 is usual
  size?: number // 1 is usual
  side?: 'top' // only there, or where the icing is; otherwise all over
  drawing?: DrawnStroke[] // when the small things are your own
  icing?: string // its color
}

export const BITS = {
  sprinkles: 'Sprinkles',
  pearls: 'Pearls',
  chips: 'Chips',
  confetti: 'Confetti',
  stars: 'Stars',
  hearts: 'Hearts',
  flowers: 'Flowers',
  cubes: 'Cubes',
  own: 'My own',
}
export type Bit = keyof typeof BITS

const CANDY = ['#ff5d8f', '#ffc23d', '#4cc9a4', '#4f8dff', '#ffffff']

/** Colors that go well together, to start from. */
export const MIXES: Record<string, string[]> = {
  Candy: CANDY,
  Chocolate: ['#3b1f14', '#6b3a22', '#f3e3cf'],
  Pastel: ['#ffc9d9', '#cfe3ff', '#d6f2dd', '#fff0c2', '#e4d6ff'],
  Gold: ['#d9a520', '#f3d27a', '#fff6dc'],
  Mono: ['#14161c', '#ffffff', '#9aa3b5'],
}

const USUAL: Record<Exclude<Bit, 'own'>, string[]> = {
  sprinkles: CANDY,
  confetti: CANDY,
  pearls: ['#ffffff', '#f3e3cf'],
  chips: ['#3b1f14'],
  stars: ['#ffc23d'],
  hearts: ['#ff4d6d'],
  flowers: ['#ffffff', '#ff9ebb'],
  cubes: ['#ffffff'],
}
export const MOST_COLORS = 6

/** The colors it has now. A drawing of your own keeps the ones you drew it with. */
export const colorsOf = ({ bit, colors }: Topping): string[] | undefined =>
  colors ?? (bit && bit !== 'own' ? USUAL[bit] : undefined)

export const ICINGS = ['#ff8fb8', '#5a2f1c', '#fff7ea', '#ffd45e', '#8fe0c0']

/** You look at the front of these, so that is where the icing goes. The others have it on their top. */
export const isFrontal = (shape: SolidShape) => shape === 'ring' || shape === 'bar' || shape === 'pill' || shape === 'own'
