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
const TWO_ROWS = 124 // the drawing tools on a phone
const PILL = 148 // how long the tools are while you carry them along an edge
const GAP = 20 // between the tools and the edge of the screen
/** How much room the logo, your slides and "See website" take up at the top. */
export const HEADER = 76
export const isPhone = (width: number) => width < 600 // the same as in studio.css

type Size = { width: number; height: number }
export type Screen = Size

/** How big the tools are; without a Pencil there are only a few. Carried, they are a small pill that shows how they will land. */
export function sizeAt(spot: Spot, screen: Screen, carried: boolean, few = false): Size {
  if (!few && !carried && !isUpright(spot) && !isCorner(spot) && isPhone(screen.width)) {
    return { width: screen.width - 24, height: TWO_ROWS }
  }
  if (isCorner(spot)) return { width: THICK, height: THICK }
  if (isUpright(spot)) {
    return { width: THICK, height: carried ? PILL : Math.min(few ? 472 : 680, screen.height - HEADER - 32) }
  }
  return { width: carried ? PILL : Math.min(few ? 484 : 876, screen.width - 24), height: THICK }
}

/** Where the middle of the tools rests. */
export function restingPlace(spot: Spot, screen: Screen, tall = THICK): [x: number, y: number] {
  const near = GAP + THICK / 2
  let x = screen.width / 2
  if (spot.endsWith('left')) x = near
  if (spot.endsWith('right')) x = screen.width - near
  if (isUpright(spot)) return [x, (HEADER + screen.height - 12) / 2]
  return [x, spot.startsWith('top') ? HEADER + tall / 2 : screen.height - GAP - tall / 2]
}

/* The row of slides. It lies along any side of the screen, but never on the same one as the tools. */

const OPPOSITE: Record<Edge, Edge> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }

/**
 * Two that would end up on the same side: the one that was there first makes room. At the top
 * there is room for both. On a wide screen the tools go next to the slide you work on, because
 * at the top they would lie over it.
 */
export function makeRoom(tools: Spot, strip: Edge, moved: 'tools' | 'strip', isWide = false): { spot: Spot; strip: Edge } {
  if (tools !== strip || strip === 'top') return { spot: tools, strip }
  if (moved === 'tools') return { spot: tools, strip: OPPOSITE[strip] }
  return { spot: isWide && strip === 'bottom' ? 'left' : OPPOSITE[strip], strip }
}

/** On a phone it only comes out when you ask for it, always under the logo. */
export function stripOn(edge: Edge, width: number): Edge {
  return isPhone(width) ? 'top' : edge
}

/** Where your slides will land if you let go here: always the closest side. */
export function stripAt(x: number, y: number, { width, height }: Size): Edge {
  if (isPhone(width)) return 'top'
  const side = x < width / 2 ? 'left' : 'right'
  const end = y < height / 2 ? 'top' : 'bottom'
  return Math.min(x, width - x) < Math.min(y, height - y) ? side : end
}

// How big its parts are. The same as in studio.css.
const LYING = { thick: 56, tile: 66, join: 24, ends: 40, add: 44, design: 56 }
const STANDING = { thick: 68, tile: 38, join: 20, ends: 38, add: 44, design: 52 }

/** How long it is with this many slides, when there is enough room. */
export function stripLength(slides: number, upright: boolean, canAdd: boolean) {
  const { tile, join, ends, add, design } = upright ? STANDING : LYING
  return slides * (tile + join) - join + ends + design + (canAdd ? add : 0)
}

type Strip = { x: number; y: number; width: number; height: number } // x and y are its middle

const TOP = 38
/** On a phone only the slide you are on, between the logo and your account. Tapped, it grows over them. */
export function phoneStrip(width: number, isOut: boolean): Strip {
  if (isOut) return { x: width / 2, y: TOP, width: width - 24, height: LYING.thick }
  const [from, to] = [64, width - 116]
  return { x: (from + to) / 2, y: TOP, width: Math.min(156, to - from), height: 44 }
}

/** Where your slides rest, clear of the buttons at the top and of the tools, also when those shrink while you draw. */
export function stripPlace(edge: Edge, length: number, tools: Spot, screen: Screen): Strip {
  const { width, height } = screen
  const corner = cornerFor(tools)
  const takes = (end: Edge, side: Edge) => tools === end || corner === `${end}-${side}`
  if (isUpright(edge)) {
    const from = HEADER + (takes('top', edge) ? 88 : 8)
    const to = height - (takes('bottom', edge) ? 108 : 14)
    const long = Math.min(length, to - from)
    const y = Math.min(Math.max(height / 2, from + long / 2), to - long / 2)
    return { x: edge === 'left' ? 8 + STANDING.thick / 2 : width - 8 - STANDING.thick / 2, y, width: STANDING.thick, height: long }
  }
  let [from, to] = [12, width - 12]
  if (edge === 'bottom') {
    if (corner === 'bottom-left') from = 108
    if (corner === 'bottom-right') to = width - 108
  } else {
    from = width < 860 ? 76 : 196 // next to the logo
    to = width - 228 // and your account
  }
  const long = Math.min(length, to - from)
  const x = Math.min(Math.max(width / 2, from + long / 2), to - long / 2)
  return { x, y: edge === 'top' ? TOP : height - 14 - LYING.thick / 2, width: long, height: LYING.thick }
}

/** While you carry it: small, and shaped the way it will land. */
export const carriedStrip = (edge: Edge) => (isUpright(edge) ? { width: 68, height: 96 } : { width: 124, height: 56 })
