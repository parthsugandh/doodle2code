export type Hand = 'pencil' | 'mouse' | 'finger' | 'none' // what you draw with

export type Step = {
  title: string
  text: string
  target: string[] // what the ring lies around: the first of these that you can see, together with what belongs to it
}

const SLIDE = '.cell.open .page-frame'

/** What the tutorial tells you, in the words for what you draw with. */
export function stepsFor({ hand, blank, narrow }: { hand: Hand; blank: boolean; narrow: boolean }): Step[] {
  const draw = {
    pencil: 'Draw on it with your Pencil. A finger scrolls.',
    mouse: 'Draw on it with your mouse or trackpad.',
    finger: 'Draw on it with one finger. Two fingers scroll.',
    none: 'Tap anything on it to change it.',
  }[hand]
  const start = hand === 'none' ? 'Pick a template to begin.' : `Pick a template, or just begin. ${draw}`
  return [
    { title: 'This is your slide', text: blank ? start : `${draw}${hand === 'none' ? '' : ' It becomes your website.'}`, target: [SLIDE] },
    {
      title: 'Change anything',
      text: 'Tap something on your slide. You can change its look, make it move, or pull the round arrow to link it.',
      target: ['.canvas .thing-body[aria-pressed="true"]', '.cell.open .canvas [data-thing]', SLIDE],
    },
    {
      title: 'These are your tools',
      text:
        hand === 'none'
          ? 'Add words, pictures and shapes. Draw brings out the pencil.'
          : narrow
            ? 'Pencil, eraser and colors. Simple brings words, pictures and shapes.'
            : 'Pencil, eraser, Reshape and colors. Add brings words, pictures and shapes.',
      target: ['.palette'],
    },
    {
      title: 'These are all your slides',
      text: 'The flower adds one. Design changes the colors and letters of your whole website.',
      target: ['.slides'],
    },
    {
      title: 'See it for real',
      text: 'This opens your finished website. From there you can share it or download its code.',
      target: ['.try'],
    },
  ]
}

export type Box = { left: number; top: number; width: number; height: number }
type Size = { width: number; height: number }

const GAP = 16
const EDGE = 12

/** Where the card goes: next to what it is about, and never off the screen. Floor is where the tools begin. */
export function placeCard(target: Box, card: Size, screen: Size, floor = screen.height): { left: number; top: number } {
  const between = (at: number, most: number) => Math.max(EDGE, Math.min(at, most - EDGE))
  const left = between(target.left + target.width / 2 - card.width / 2, screen.width - card.width)
  const top = between(target.top + target.height / 2 - card.height / 2, floor - card.height)
  const below = target.top + target.height + GAP
  if (below + card.height + EDGE <= floor) return { left, top: below }
  const above = target.top - GAP - card.height
  if (above >= EDGE) return { left, top: above }
  const right = target.left + target.width + GAP
  if (right + card.width + EDGE <= screen.width) return { left: right, top }
  const before = target.left - GAP - card.width
  if (before >= EDGE) return { left: before, top }
  return { left, top: between(floor - GAP - card.height, floor - card.height) } // no room around it, so on its lower end
}
