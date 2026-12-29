type Box = { left: number; right: number; top: number; bottom: number }

const REACH = 64 // px around a corner that counts as being there
const ALONG = 170 // under the slide, where the zoom buttons are
const MIDDLE = 110 // to both sides of the middle

/** What you are close to: a corner, the middle of the bottom, or nothing. */
export function nearAt({ left, right, top, bottom }: Box, x: number, y: number): string {
  const side = x < (left + right) / 2 ? 'left' : 'right'
  const out = side === 'left' ? left - x : x - right // below zero is within the slide
  if (out > REACH) return ''
  if (Math.abs(y - top) < REACH && out > -REACH) return `top ${side}`
  if (y > bottom - REACH && y < bottom + REACH + 8 && out > (y > bottom ? -ALONG : -REACH)) return `bottom ${side}`
  if (y > bottom - REACH && y < bottom + REACH + 16 && Math.abs(x - (left + right) / 2) < MIDDLE) return 'middle'
  return ''
}
