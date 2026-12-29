/** Hue goes from 0 to 360; saturation and value (brightness) from 0 to 1. */
export type Hsv = { h: number; s: number; v: number }

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const v = Math.max(r, g, b)
  const range = v - Math.min(r, g, b)
  let h = 0
  if (range > 0) {
    if (v === r) h = ((g - b) / range + 6) % 6
    else if (v === g) h = (b - r) / range + 2
    else h = (r - g) / range + 4
  }
  return { h: h * 60, s: v === 0 ? 0 : range / v, v }
}

export function hsvToRgb({ h, s, v }: Hsv): [number, number, number] {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))))
  }
  return [channel(5), channel(3), channel(1)]
}

export function hsvToHex(hsv: Hsv) {
  return `#${hsvToRgb(hsv)
    .map((c) => c.toString(16).padStart(2, '0'))
    .join('')}`
}

/** Reads what someone typed, with or without the #. Null if it is not a colour code. */
export function parseHex(text: string): string | null {
  const code = text.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{6}$/.test(code)) return `#${code}`
  if (/^[0-9a-f]{3}$/.test(code)) return `#${[...code].map((c) => c + c).join('')}`
  return null
}

// Saturation and brightness make a square, but the picker is round. These stretch one
// into the other, so that the pure colours in the square's corners can still be reached.
// Everything runs from -1 to 1.
export function squareToDisc(x: number, y: number): [number, number] {
  return [x * Math.sqrt(1 - (y * y) / 2), y * Math.sqrt(1 - (x * x) / 2)]
}

export function discToSquare(u: number, v: number): [number, number] {
  const root = (n: number) => Math.sqrt(Math.max(0, n))
  const stretch = (a: number, b: number) => {
    const base = 2 + a * a - b * b
    const twist = 2 * Math.SQRT2 * a
    return Math.min(1, Math.max(-1, (root(base + twist) - root(base - twist)) / 2))
  }
  return [stretch(u, v), stretch(v, u)]
}

/** How bright a colour looks, from 0 to 1 (the WCAG way). */
export function brightness(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Black or white, whichever is easier to read on this colour. */
export function readableOn(hex: string): '#ffffff' | '#111111' {
  return brightness(hex) > 0.18 ? '#111111' : '#ffffff'
}

/** Mixes in some white: 0 changes nothing, 1 is all white. */
export function lighter(hex: string, amount: number): string {
  const parts = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `#${parts.map((v) => Math.round(v + (255 - v) * amount).toString(16).padStart(2, '0')).join('')}`
}

/** From the first color (0) to the second (1), and anything in between. */
export function mix(from: string, to: string, amount: number): string {
  const [a, b] = [from, to].map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, '0')).join('')}`
}

/** How easy it is to read one color on another (WCAG): from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [light, dark] = [brightness(a), brightness(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}
