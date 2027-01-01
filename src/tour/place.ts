export type Box = { left: number; top: number; width: number; height: number }
export type Size = { width: number; height: number }
export type Side = 'above' | 'below' | 'left' | 'right' | 'corner'
export type Place = { left: number; top: number; side: Side }

const GAP = 16 // px between the card and what it is about
const EDGE = 12 // px to the side of the screen

type Wish = {
  target: Box | null // what the card is about; without it the card goes in the middle
  card: Size
  screen: Size
  avoid?: Box[] // what you also have to see, such as the open menu around the target
  before?: Side // where it is now, so that it does not jump back and forth
}

/**
 * Where the card goes: next to what it is about and never on top of it, on the side with the most room.
 * When something is so large that no side has room, the card goes in the corner where it hides the least.
 */
export function placeCard({ target, card, screen, avoid = [], before }: Wish): Place {
  const most = { left: screen.width - card.width - EDGE, top: screen.height - card.height - EDGE }
  const across = (left: number) => Math.max(EDGE, Math.min(left, most.left))
  const down = (top: number) => Math.max(EDGE, Math.min(top, most.top))
  if (!target) return { left: across((screen.width - card.width) / 2), top: down((screen.height - card.height) / 2), side: 'corner' }

  const boxes = [target, ...avoid]
  const [right, bottom] = [target.left + target.width, target.top + target.height]
  const middle = { left: across(target.left + (target.width - card.width) / 2), top: down(target.top + (target.height - card.height) / 2) }
  // Level with its middle, or moved along to where it hides nothing.
  const lefts = [middle.left, ...boxes.flatMap((b) => [across(b.left - GAP - card.width), across(b.left + b.width + GAP)]), EDGE, most.left]
  const tops = [middle.top, ...boxes.flatMap((b) => [down(b.top - GAP - card.height), down(b.top + b.height + GAP)]), EDGE, most.top]
  // As close as it can be, or past the menu that it would lie on.
  const rooms: { side: Side; room: number; places: [left: number, top: number][] }[] = [
    {
      side: 'above',
      room: target.top - card.height,
      places: tops.filter((top) => top + card.height + GAP <= target.top).flatMap((top) => lefts.map((left): [number, number] => [left, top])),
    },
    {
      side: 'below',
      room: screen.height - bottom - card.height,
      places: tops.filter((top) => top >= bottom + GAP).flatMap((top) => lefts.map((left): [number, number] => [left, top])),
    },
    {
      side: 'left',
      room: target.left - card.width,
      places: lefts.filter((left) => left + card.width + GAP <= target.left).flatMap((left) => tops.map((top): [number, number] => [left, top])),
    },
    {
      side: 'right',
      room: screen.width - right - card.width,
      places: lefts.filter((left) => left >= right + GAP).flatMap((left) => tops.map((top): [number, number] => [left, top])),
    },
  ]
  const far = ([left, top]: [number, number]) => Math.hypot(left - middle.left, top - middle.top)
  const spots = rooms.flatMap(({ side, room, places }) =>
    places.map(([left, top]) => ({ left, top, side, room, far: far([left, top]), hides: hidden({ left, top, ...card }, avoid) })),
  )
  const best = spots.sort(
    (a, b) =>
      Math.round((a.hides - b.hides) / 100) ||
      Number(b.side === before) - Number(a.side === before) ||
      (a.side === b.side ? a.far - b.far : b.room - a.room),
  )[0]
  if (best) return { left: best.left, top: best.top, side: best.side }

  const corners = [most.top, EDGE].flatMap((top) => [most.left, EDGE].map((left) => ({ left: across(left), top: down(top) })))
  const cost = (at: { left: number; top: number }) => hidden({ ...at, ...card }, [target]) + 2 * hidden({ ...at, ...card }, avoid)
  return { ...corners.reduce((a, b) => (cost(b) < cost(a) - 1 ? b : a)), side: 'corner' }
}

/** How much of these boxes one box covers. */
export function hidden(box: Box, others: Box[]): number {
  return others.reduce((sum, other) => {
    const across = Math.min(box.left + box.width, other.left + other.width) - Math.max(box.left, other.left)
    const down = Math.min(box.top + box.height, other.top + other.height) - Math.max(box.top, other.top)
    return sum + (across > 0 && down > 0 ? across * down : 0)
  }, 0)
}

/** What is left of a box once another one is cut out of it. */
export function without(box: Box, cut: Box): Box[] {
  const [right, bottom] = [box.left + box.width, box.top + box.height]
  const [cutRight, cutBottom] = [cut.left + cut.width, cut.top + cut.height]
  const top = Math.max(box.top, Math.min(cut.top, bottom))
  const low = Math.max(top, Math.min(cutBottom, bottom))
  return [
    { left: box.left, top: box.top, width: box.width, height: top - box.top },
    { left: box.left, top: low, width: box.width, height: bottom - low },
    { left: box.left, top, width: Math.min(cut.left, right) - box.left, height: low - top },
    { left: Math.max(cutRight, box.left), top, width: right - Math.max(cutRight, box.left), height: low - top },
  ].filter(({ width, height }) => width > 0.5 && height > 0.5)
}
