export type Hand = 'pencil' | 'mouse' | 'finger' | 'none' // what you draw with

export type Step = {
  title: string
  text: string
  target: string[] // what the ring lies around: the first of these that you can see
  needs?: 'thing' | 'website' // something has to be chosen, or See website has to be open
}

type About = { hand: Hand; narrow: boolean; blank: boolean }

const SLIDE = '.cell.open .page-frame'
const THING = '.canvas .thing.chosen .thing-body'

/** Everything the tutorial tells you, in the order you would do it, and in the words for what you draw with. */
export function stepsFor({ hand, narrow, blank }: About): Step[] {
  const draws = hand !== 'none'
  const how = {
    pencil: 'Draw on it with your Pencil. A finger scrolls.',
    mouse: 'Draw on it with your mouse or trackpad.',
    finger: 'Draw on it with one finger. Two fingers scroll.',
    none: 'Tap anything on it to change it.',
  }[hand]
  const steps: (Step | false)[] = [
    {
      title: 'This is your slide',
      text: blank ? (draws ? `Pick a template, or begin with nothing. ${how}` : 'Pick a template to begin.') : draws ? `${how} It becomes your website.` : how,
      target: [SLIDE],
    },
    {
      title: 'Change anything',
      text: 'Tap something and this menu opens, with its words, color and effects. What you draw can even become 3D.',
      target: ['.thing-menu', THING, SLIDE],
      needs: 'thing',
    },
    {
      title: 'Make it move',
      text: 'Choose how it comes in and what a tap does. Or draw a path, and it follows your line.',
      target: ['.thing-menu [aria-label="Motion"]', '.thing-menu', SLIDE],
      needs: 'thing',
    },
    {
      title: 'Link it',
      text: 'Pull this arrow to another slide, or give it a web address.',
      target: ['.link-handle', THING, SLIDE],
      needs: 'thing',
    },
    draws && {
      title: 'Your drawing tools',
      text: narrow
        ? 'A pencil, an eraser, how thick the line is, and your colors. Undo is here too.'
        : 'A pencil and an eraser. The striped one is Reshape: circle anything, even a photo, and pull its shape.',
      target: [narrow ? '.palette' : '.stand', '.palette'],
    },
    {
      title: 'Add more',
      text: `${draws && narrow ? 'Simple brings' : 'Add'} words, pictures, buttons and shapes${draws && narrow ? ', and your logo' : ''}.`,
      target: [!draws ? '.add-tools' : narrow ? '[aria-label="Simple tools"]' : '[aria-label="Add something ready-made"]', '.palette'],
    },
    !(draws && narrow) && {
      title: 'Your own logo',
      text: 'Draw it, or bring a picture that becomes sharp at any size. Put a name beside it if you like.',
      target: ['.palette [aria-label="Logo"]', '.add-tools button:last-child', '.palette'],
    },
    !draws && {
      title: 'You can draw too',
      text: narrow
        ? 'This brings out the pencil. One finger draws, two fingers scroll.'
        : 'This brings out the pencil, and Reshape to pull anything into another shape.',
      target: ['[aria-label="Drawing tools"]', '.palette'],
    },
    {
      title: 'All your slides',
      text: narrow ? 'Tap to see them all, add one, or change their order.' : 'The flower adds one. Hold a slide to move it, and tap the one you are on for more.',
      target: ['.slides'],
    },
    {
      title: 'Design',
      text: 'Colors and letters for your whole website, and ready-made slides. Your own PDF or PowerPoint works too.',
      target: ['.slide-design', '.slides'],
    },
    {
      title: 'Your websites',
      text: 'Everything saves by itself. Here you begin a new website, open another one, or go back to an older version.',
      target: ['.account'],
    },
    {
      title: 'See your website',
      text: 'This shows the finished website, just like your visitors see it. Let’s look.',
      target: ['.try'],
    },
    !narrow && {
      title: 'On a phone too',
      text: 'It fits phones by itself. See it here, and pick which phone.',
      target: ['.see-phone'],
      needs: 'website',
    },
    {
      title: 'Share it',
      text: 'Send a link with a short name of your own, or download the code. That’s everything. Have fun!',
      target: ['.share'],
      needs: 'website',
    },
  ]
  return steps.filter((step) => step !== false)
}

export type Box = { left: number; top: number; width: number; height: number }
type Size = { width: number; height: number }

const GAP = 18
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
  return { left, top: between(floor - card.height, floor - card.height) } // no room around it, so on its lower end
}
