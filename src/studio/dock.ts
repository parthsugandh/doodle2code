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

const THICK = 76
const PILL = 148 // how long the tools are while you carry them along an edge
const GAP = 20 // between the tools and the edge of the screen
/** How much room the logo, your slides and "See website" take up at the top. On a phone they need two rows. */
export const headerFor = (width: number) => (width < 600 ? 130 : 76)

type Size = { width: number; height: number }

/** How big the tools are; without a Pencil there are only a few. Carried, they are a small pill that shows how they will land. */
export function sizeAt(spot: Spot, screen: Size, carried: boolean, few = false): Size {
  if (isCorner(spot)) return { width: THICK, height: THICK }
  if (isUpright(spot)) {
    return { width: THICK, height: carried ? PILL : Math.min(few ? 470 : 636, screen.height - headerFor(screen.width) - 32) }
  }
  return { width: carried ? PILL : Math.min(few ? 470 : 760, screen.width - 24), height: THICK }
}

/** Where the middle of the tools rests. */
export function restingPlace(spot: Spot, screen: Size): [x: number, y: number] {
  const near = GAP + THICK / 2
  let x = screen.width / 2
  if (spot.endsWith('left')) x = near
  if (spot.endsWith('right')) x = screen.width - near
  const header = headerFor(screen.width)
  if (isUpright(spot)) return [x, (header + screen.height - 12) / 2]
  return [x, spot.startsWith('top') ? header + THICK / 2 : screen.height - near]
}

const ZOOM = { width: 128, height: 40 } // the same as in studio.css
const HANDLE = { width: 78, height: 62 } // half of "Pull for more room" in the middle under the slide, and all of its height

/** Where the zoom goes: under the slide, at its right corner. It never leaves the screen or touches the tools. */
export function zoomPlace(slide: { right: number; bottom: number }, spot: Spot, screen: Size, few: boolean) {
  const most = screen.width - ZOOM.width - 12
  const beside = Math.max(slide.right - ZOOM.width, screen.width / 2 + HANDLE.width)
  // Without room next to the handle, it goes under that.
  const [left, under] = beside > most ? [Math.min(slide.right - ZOOM.width, most), HANDLE.height] : [beside, 0]
  const lowest = screen.height - GAP - ZOOM.height
  const top = Math.max(headerFor(screen.width), Math.min(slide.bottom + 14 + under, lowest))
  const tools = sizeAt(spot, screen, false, few)
  const [x, y] = restingPlace(spot, screen)
  const [right, high] = [x + tools.width / 2 + 8, y - tools.height / 2 - 8 - ZOOM.height]
  const meet =
    left < right && left + ZOOM.width > x - tools.width / 2 - 8 && top > high && top < y + tools.height / 2 + 8
  if (!meet) return { left, top }
  if (isUpright(spot) && x > screen.width / 2) return { left: x - tools.width / 2 - 8 - ZOOM.width, top }
  if (right <= most) return { left: right, top: Math.min(lowest, Math.max(top, y - ZOOM.height / 2)) }
  return { left, top: spot.startsWith('top') ? y + tools.height / 2 + 8 : high }
}
