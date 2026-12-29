/** A color as PowerPoint says it: a start, and then steps such as "20% lighter". */
export type Rgb = { r: number; g: number; b: number; a: number } // 0 to 1
export type Change = [name: string, amount: number]

export const cssOf = ({ r, g, b, a }: Rgb) =>
  `rgb(${[r, g, b].map((c) => Math.round(c * 255)).join(' ')}${a < 1 ? ` / ${Math.round(a * 1000) / 1000}` : ''})`

export const hexOf = ({ r, g, b }: Rgb) =>
  `#${[r, g, b].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`

export function fromHex(hex: string): Rgb {
  const [r, g, b] = [0, 2, 4].map((at) => (parseInt(hex.slice(at, at + 2), 16) || 0) / 255)
  return { r, g, b, a: 1 }
}

const limit = (n: number) => Math.min(1, Math.max(0, n))
// Mixing with white or black is done with light itself, not with the numbers of the screen.
const toLight = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toScreen = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

const each = (color: Rgb, how: (c: number) => number): Rgb => ({
  ...color,
  r: limit(how(color.r)),
  g: limit(how(color.g)),
  b: limit(how(color.b)),
})

/** `amount` is a share: 1 is all of it. */
export function change(color: Rgb, [name, amount]: Change): Rgb {
  switch (name) {
    case 'alpha':
      return { ...color, a: limit(amount) }
    case 'alphaMod':
      return { ...color, a: limit(color.a * amount) }
    case 'alphaOff':
      return { ...color, a: limit(color.a + amount) }
    case 'tint':
      return each(color, (c) => toScreen(toLight(c) * amount + 1 - amount))
    case 'shade':
      return each(color, (c) => toScreen(toLight(c) * amount))
    case 'inv':
      return each(color, (c) => toScreen(1 - toLight(c)))
    case 'gray': {
      const gray = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b
      return each(color, () => gray)
    }
  }
  const [h, s, l] = toHsl(color)
  const next = { hue: h, sat: s, lum: l }
  const [, part, how] = /^(hue|sat|lum)(Mod|Off)?$/.exec(name) ?? []
  if (!part) return color
  const was = next[part as keyof typeof next]
  next[part as keyof typeof next] = how === 'Mod' ? was * amount : how === 'Off' ? was + amount : amount
  return { ...fromHsl(((next.hue % 1) + 1) % 1, limit(next.sat), limit(next.lum)), a: color.a }
}

function toHsl({ r, g, b }: Rgb): [number, number, number] {
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)]
  const [l, wide] = [(most + least) / 2, most - least]
  if (wide === 0) return [0, 0, l]
  const s = wide / (1 - Math.abs(2 * l - 1))
  const h = most === r ? (g - b) / wide : most === g ? (b - r) / wide + 2 : (r - g) / wide + 4
  return [((h + 6) % 6) / 6, s, l]
}

export function fromHsl(h: number, s: number, l: number): Rgb {
  const channel = (n: number) => {
    const at = (n + h * 12) % 12
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(at - 3, 9 - at, 1))
  }
  return { r: channel(0), g: channel(8), b: channel(4), a: 1 }
}
