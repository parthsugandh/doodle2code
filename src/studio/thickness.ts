export type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom' | 'width' | 'height'>

/** The value at this share of the way along, kept inside the ends. */
export function valueAt(share: number, min: number, max: number) {
  const value = min + Math.min(1, Math.max(0, share)) * (max - min)
  return Math.round(value * 10) / 10
}

/** Which edge of the screen the tools are at, so that the bubble opens the other way. */
export function restingEdge(box: Box, upright: boolean, screen: { width: number; height: number }) {
  if (upright) return box.left + box.right < screen.width ? 'left' : 'right'
  return box.top + box.bottom < screen.height ? 'top' : 'bottom'
}

/**
 * A gentle wave as an SVG path. Normally it swells from a hair to a brush mark; with
 * `single` it is only the middle line, to be stroked.
 */
export function wave(width: number, height: number, single = false) {
  const steps = 32
  const middle = (t: number) => height / 2 - Math.sin(t * Math.PI * 3) * height * 0.13
  const half = (t: number) => 1.1 + 5.4 * t ** 1.4
  const point = (t: number, side: number) =>
    `${(t * width).toFixed(1)} ${(middle(t) + side * half(t)).toFixed(1)}`
  const ts = Array.from({ length: steps + 1 }, (_, i) => i / steps)
  if (single) return `M${ts.map((t) => point(t, 0)).join('L')}`
  const top = ts.map((t) => point(t, -1))
  const back = ts.map((t) => point(t, 1)).reverse()
  const end = half(1)
  return `M${top.join('L')}A${end} ${end} 0 0 1 ${back.join('L')}Z`
}
