import iconFile from '../assets/icon.svg?raw'
import { COLOR } from '../mosaic/shapes'

export { BRIGHT, COLOR, SHAPE_NAMES, SHAPES, type ShapeName } from '../mosaic/shapes'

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
