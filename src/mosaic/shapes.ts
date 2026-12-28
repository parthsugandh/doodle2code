/** The colors and shapes that the home site and the drawing app share. */
export const COLOR = {
  blue: '#0f2ef1',
  sun: '#ffc23d',
  rose: '#ff8fb0',
  mint: '#7fd6b0',
  sky: '#a9c8ff',
  ink: '#101010',
  white: '#fff',
}
export const BRIGHT = [COLOR.blue, COLOR.sun, COLOR.rose, COLOR.mint, COLOR.sky]

/** Slightly wobbly shapes, each on a 100 by 100 tile. */
export const SHAPES = {
  circle: 'M50 4C78 3 97 24 96 51 95 78 76 97 49 96 22 95 3 75 4 49 5 23 25 5 50 4Z',
  square: 'M5 5C35 3 66 6 95 4 97 34 94 66 96 95 66 97 34 94 5 96 3 66 6 35 5 5Z',
  arch: 'M5 96C4 76 3 62 4 48 6 20 26 4 51 4 78 5 96 22 96 50 97 66 95 82 96 96 66 97 35 95 5 96Z',
  slope: 'M4 96C3 66 5 34 4 4 36 34 66 66 96 95 66 97 34 95 4 96Z',
  quarter: 'M4 4C34 3 66 5 96 4 97 56 56 97 4 96 5 66 3 34 4 4Z',
  leaf: 'M5 95C2 45 44 3 95 5 98 56 56 98 5 95Z',
  star: 'M50 3C55 36 64 45 97 50 64 55 55 64 50 97 45 64 36 55 3 50 36 45 45 36 50 3Z',
  flower: 'M50 30C56-2 92 6 77 36 107 40 100 78 70 70 72 104 34 102 36 72 4 82-3 44 26 38 8 10 43-3 50 30Z',
}
export type ShapeName = keyof typeof SHAPES
export const SHAPE_NAMES = Object.keys(SHAPES) as ShapeName[]
