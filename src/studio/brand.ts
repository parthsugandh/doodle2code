import { brightness } from '../draw/color'
import { SHAPES } from '../mosaic/shapes'
import { paletteOf, styleOf } from './designs'
import type { FontName, WordStyle } from './fonts'
import type { OwnLogo } from './ownLogo'
import type { Site } from './site'

/** The name beside your logo. Without text, there is only the logo. */
export type LogoText = { text: string; face?: FontName; color?: string }

/** What is in the top left corner of the finished website. */
export type Brand = {
  logo?: OwnLogo // yours; until you have one there is a small shape in the color of your website
  mark: string // the color of that shape
  text: string
  words: WordStyle // how that text looks
  color: string
  dark: boolean // so light that it needs something dark behind it
}

export const MOST_LOGO_TEXT = 30 // letters
const SIZE = 19 // px
const LIGHT = 0.6 // brighter than this is lost on light glass

/** A website has a name from the start. With a logo of your own, the name is there once you ask for it. */
export function brandOf(site: Site, name: string): Brand {
  const { logo, logoText } = site
  const design = site.slides.find((slide) => slide.design)?.design
  const text = (logoText?.text ?? (logo ? '' : name)).trim()
  const own = logoText?.color
  const dark = (text !== '' && own !== undefined && brightness(own) > LIGHT) || (own === undefined && logo?.light === true)
  return {
    logo,
    mark: design ? paletteOf(design).main : '#0f2ef1',
    text,
    words: { font: 'heading', face: logoText?.face ?? (design ? styleOf(design).heading : 'hanken'), size: SIZE },
    color: own ?? (dark ? '#ffffff' : '#14161c'),
    dark,
  }
}

/** That small shape as a picture of its own. */
export const markPicture = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><path d="${SHAPES.flower}" fill="${color}"/></svg>`
