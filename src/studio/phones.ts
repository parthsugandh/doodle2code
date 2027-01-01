import type { CSSProperties } from 'react'

/** How a phone looks from the front. All sizes are the ones a website sees, in CSS pixels. */
export type Phone = {
  name: string
  width: number
  height: number
  above: number // what the phone and its browser keep for themselves at the top
  below: number
  round: number // its corners
  camera: 'island' | 'notch' | 'dot' | 'none' // the oldest one has a round button below the screen instead
}
export type Brand = { name: string; phones: Phone[] }

// On an iPhone the address is at the bottom, on the others at the top.
type Kind = Pick<Phone, 'above' | 'below' | 'round' | 'camera'>
const ISLAND: Kind = { above: 59, below: 98, round: 55, camera: 'island' }
const THIN_ISLAND: Kind = { above: 62, below: 98, round: 62, camera: 'island' }
const NOTCH: Kind = { above: 47, below: 98, round: 47, camera: 'notch' }
const BUTTON: Kind = { above: 20, below: 94, round: 4, camera: 'none' }
const ANDROID: Kind = { above: 92, below: 24, round: 34, camera: 'dot' }
const SQUARE: Kind = { ...ANDROID, round: 12 }

const all = (brand: string, kind: Kind, width: number, height: number, ...names: string[]) =>
  names.map((name): Phone => ({ name: `${brand} ${name}`, width, height, ...kind }))

const inOrder = (phones: Phone[], ...names: string[]) => names.map((name) => phones.find((p) => p.name.endsWith(` ${name}`))!)

const IPHONES = [
  ...all('iPhone', THIN_ISLAND, 440, 956, '18 Pro Max', '17 Pro Max', '16 Pro Max'),
  ...all('iPhone', THIN_ISLAND, 402, 874, '18 Pro', '17 Pro', '17', '16 Pro'),
  ...all('iPhone', { ...THIN_ISLAND, above: 68 }, 420, 912, 'Air'),
  ...all('iPhone', ISLAND, 430, 932, '16 Plus', '15 Pro Max', '15 Plus', '14 Pro Max'),
  ...all('iPhone', ISLAND, 393, 852, '16', '15 Pro', '15', '14 Pro'),
  ...all('iPhone', NOTCH, 428, 926, '14 Plus', '13 Pro Max', '12 Pro Max'),
  ...all('iPhone', NOTCH, 390, 844, '17e', '16e', '14', '13 Pro', '13', '12 Pro', '12'),
  ...all('iPhone', NOTCH, 375, 812, '13 mini', '12 mini'),
  ...all('iPhone', NOTCH, 414, 896, '11'),
  ...all('iPhone', BUTTON, 375, 667, 'SE'),
]

/** An Android phone can also show everything bigger or smaller, so those sizes are how they come out of the box. */
export const BRANDS: Brand[] = [
  {
    name: 'iPhone',
    phones: inOrder(
      IPHONES,
      ...['18 Pro Max', '18 Pro', 'Air', '17 Pro Max', '17 Pro', '17', '17e', '16 Pro Max', '16 Pro', '16 Plus', '16', '16e'],
      ...['15 Pro Max', '15 Pro', '15 Plus', '15', '14 Pro Max', '14 Pro', '14 Plus', '14', '13 Pro Max', '13 Pro', '13'],
      ...['13 mini', '12 Pro Max', '12 Pro', '12', '12 mini', '11', 'SE'],
    ),
  },
  {
    name: 'Galaxy',
    phones: [
      ...all('Galaxy', SQUARE, 384, 832, 'S26 Ultra', 'S25 Ultra', 'S24 Ultra'),
      ...all('Galaxy', ANDROID, 384, 832, 'S26+', 'S25+', 'S24+'),
      ...all('Galaxy', ANDROID, 360, 780, 'S26', 'S25', 'S24'),
      ...all('Galaxy', ANDROID, 384, 832, 'A55'),
    ],
  },
  {
    name: 'Pixel',
    phones: [
      ...all('Pixel', ANDROID, 427, 952, '11 Pro', '10 Pro', '9 Pro'),
      ...all('Pixel', ANDROID, 448, 997, '11 Pro XL', '10 Pro XL', '9 Pro XL'),
      ...all('Pixel', ANDROID, 412, 924, '10', '9', '9a'),
      ...all('Pixel', ANDROID, 412, 915, '8', '7'),
    ],
  },
  {
    name: 'Other',
    phones: [
      ...all('Redmi', ANDROID, 393, 873, 'Note'),
      ...all('Small', ANDROID, 360, 800, 'Android'),
      ...all('Large', ANDROID, 412, 915, 'Android'),
    ],
  },
]

export const USUAL = 'iPhone 17'
const PHONES = BRANDS.flatMap((brand) => brand.phones)

/** What is remembered can be from another version of this list. */
export const phoneCalled = (name: string) => PHONES.find((p) => p.name === name) ?? PHONES.find((p) => p.name === USUAL)!

const TOP = 76 // under the buttons
const EDGE = 9 // the metal around the screen
const CHIN = 54 // above and below the screen of a phone with a button
const ROOM = 18

/** How big to show it, so that all of it fits under the buttons. Never bigger than it is. */
export function fitPhone(phone: Phone, screen: { width: number; height: number }) {
  const chin = phone.camera === 'none' ? CHIN : 0
  const scale = Math.min(
    1,
    (screen.height - TOP - ROOM - 2 * EDGE) / (phone.height + 2 * chin),
    (screen.width - 2 * ROOM - 2 * EDGE) / phone.width,
  )
  const free = screen.height - TOP - ROOM - 2 * EDGE - (phone.height + 2 * chin) * scale
  return { scale, top: TOP + EDGE + free / 2 + chin * scale, chin }
}

/** Says where the phone is and how big. The website in it and what lies on top both go by this. */
export function phoneStyle(phone: Phone, screen: { width: number; height: number }) {
  const { scale, top, chin } = fitPhone(phone, screen)
  return {
    '--phone-wide': `${phone.width}px`,
    '--phone-tall': `${phone.height}px`,
    '--phone-above': `${phone.above}px`,
    '--phone-below': `${phone.below}px`,
    '--phone-round': `${phone.round}px`,
    '--phone-chin': `${chin}px`,
    '--phone-top': `${top}px`,
    '--phone-scale': scale,
  } as CSSProperties
}
