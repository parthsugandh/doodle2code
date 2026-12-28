/** Open along an edge, or shrunk to a circle in a corner. */
export type Edge = 'top' | 'bottom' | 'left' | 'right'
export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export type Spot = Edge | Corner

const CORNER = 0.2 // the share of the screen, from each side, that counts as a corner

/** Where the tools will land if you let go here. */
export function spotAt(x: number, y: number, width: number, height: number): Spot {
  const across = x / width
  const down = y / height
  const side = across < 0.5 ? 'left' : 'right'
  const end = down < 0.5 ? 'top' : 'bottom'
  const nearSide = Math.min(across, 1 - across) < CORNER
  const nearEnd = Math.min(down, 1 - down) < CORNER
  if (nearSide && nearEnd) return `${end}-${side}`
  // Otherwise the closest edge, in real distance, so it feels the same in any direction.
  return Math.min(x, width - x) < Math.min(y, height - y) ? side : end
}

export function isCorner(spot: Spot): spot is Corner {
  return spot.includes('-')
}

export function isUpright(spot: Spot) {
  return spot === 'left' || spot === 'right'
}

/** The corner the tools shrink into: the nearest one, on the right if there is a choice. */
export function cornerFor(spot: Spot): Corner {
  if (isCorner(spot)) return spot
  if (spot === 'left') return 'bottom-left'
  return spot === 'top' ? 'top-right' : 'bottom-right'
}

/** Where a circle opens. */
export function edgeFor(spot: Spot): Edge {
  if (!isCorner(spot)) return spot
  return spot.startsWith('top') ? 'top' : 'bottom'
}
