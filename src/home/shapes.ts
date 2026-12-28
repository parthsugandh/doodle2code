import iconFile from '../assets/icon.svg?raw'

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

/** Hand-drawn button outlines, 312 by 138. */
export const OUTLINES = [
  'M30 64C20 28 78 12 152 15c80 2 134 16 130 51-3 38-68 50-142 48C70 113 38 97 30 64z',
  'M26 34C60 10 110 26 158 18s104-10 126 16c16 24 4 66-14 82-36 14-74-2-116 4S52 134 32 112C16 92 14 52 26 34z',
  'M40 20c70-12 160 6 226-4 26 8 16 34 24 54s2 42-22 48c-74 6-156-8-224 2-30-2-20-34-26-52S18 24 40 20z',
  'M156 8c60 0 132 26 134 58s-60 62-132 60S22 100 22 68 96 8 156 8z',
]

/** What you can make, as line icons, 24 by 24. */
export const ICONS = {
  Draw: 'M14 6.500l3.500 3.500M4 20l1.200-5L16 4.200a2.500 2.500 0 013.700 3.500L9 18.700z',
  Looks: 'M11 3c1 5.500 2.700 7.200 8 8-5.300 1-7 2.700-8 8-1-5.300-2.700-7-8-8 5.300-.8 7-2.500 8-8zM19 17v4M17 19h4',
  Motion: 'M9.500 12a5.700 5.700 0 1011.400 0 5.700 5.700 0 10-11.400 0M2.500 8.500h5M4 12h2.500M2.500 15.500h5',
  Link: 'M20 10.500A8.300 8.300 0 1117.600 6M9.300 14.700l5-5M10 9.500h4.500V14',
  Slides: 'M5 6h9a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2zM19 8v8M22 9.500v5',
  Pictures:
    'M6 4.500h12a2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2v-11a2 2 0 012-2zM4 16.500l4.500-4.500 4 4 3-3 4.500 4.500M15 8.700h.01',
  Words: 'M5 8V5h14v3M12 5v14M9 19h6',
  Website: 'M5 4.500h14a2 2 0 012 2v11a2 2 0 01-2 2H5a2 2 0 01-2-2v-11a2 2 0 012-2zM3 9.500h18M6 7h.01M9 7h.01',
}

/** The pencil "d" from the logo, in white on blue. */
export const MARK = iconFile.replaceAll('rgb(255,255,255)', COLOR.blue).replaceAll('rgb(15,46,241)', '#fff')
