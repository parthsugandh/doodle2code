import type { Look } from './designs'
import type { Layout } from './templates'
import type { Thing } from './things'

/** Slides that look and move like the ones on our own home page, with words that fit anyone. */
export type HomeLayout =
  | 'gather'
  | 'orbit'
  | 'choices'
  | 'scribble'
  | 'showcase'
  | 'guide'
  | 'headline'
  | 'feature'
  | 'tools'
  | 'posters'
  | 'plan'
  | 'play'
  | 'questions'
  | 'finale'
  | 'footer'

const LEFT = 56
const MIDDLE = 512
const mosaic: Look = { palette: 'mosaic', style: 'modern' }
const arriving = (things: Thing[], arrives: Thing['arrives']) => things.map((thing) => ({ ...thing, arrives }))
const moving = (thing: Thing, motion: Thing['motion']): Thing => ({ ...thing, motion })
const SHAPES = ['flower', 'star', 'leaf', 'arch', 'quarter', 'slope', 'circle', 'flower'] as const

const FEATURES = [
  ['Made just for you', 'We listen first, and then make\nsomething that fits.', 'A talk, free of charge\nA plan in plain words\nNo surprises'],
  ['Good to look at', 'Clear shapes, strong colors and\nroom to breathe.', 'Your own colors\nYour own letters\nYour own pictures'],
  ['Always up to date', 'Things change. What we make\nchanges with you.', 'Small changes the same day\nYou can do it yourself too'],
  ['Full of life', 'A little movement makes people\nlook, and remember.', 'On a phone and a big screen\nNever in the way'],
  ['We stay around', 'After the start we are still here\nwhen you need us.', 'Real people who answer\nEvery day of the week'],
]

const TOOLS = [
  ['Quick answers', 'You hear from us\nwithin a day.'],
  ['Fair prices', 'You know what it\ncosts up front.'],
  ['One contact', 'The same person,\nfrom start to end.'],
  ['On time', 'We say when, and\nthen it is there.'],
  ['Open house', 'Come by and see\nhow we work.'],
  ['Your ideas', 'Bring them along,\nrough ones too.'],
  ['Kept safe', 'What is yours\nstays yours.'],
  ['Near you', 'In town, and\nonline too.'],
]

const STEPS = `Say hello
Write to us, or come by.
Tell us what you have in mind.

Get a plan
We write down what we will do,
when, and what it costs.

See the first version
You look at it early, while
everything can still change.

Make it yours
Say what you like and what you
do not. We change it.

Start using it
It is ready. We show you how
it works, and stay around.`

const QUESTIONS = `How long does it take?
Most things are ready in two weeks.
Big ones take a little longer.

What does it cost?
That depends on what you need.
You always know it before we start.

Can I change it later?
Yes, at any time. Small changes
you can do yourself.

Do you work with small companies?
Most of the people we work with
have fewer than ten colleagues.

Where can I find you?
In town, and online. Write to us
and we will plan a visit.`

export const HOME_LAYOUTS: Record<HomeLayout, Layout> = {
  gather: {
    name: 'Flying mosaic',
    art: 'gather',
    look: mosaic,
    make: ({ stack, title, text, wobbly, hand }) => [
      ...stack([title('Every piece\nin its place', 50), text('Say how you work, in two\nor three short lines.', 20), wobbly('Show me', 1, 0, 170, 68)], 132, { middle: 296 }),
      ...stack([hand('And that’s how it comes together.', 38, 'center')], MIDDLE, { top: 616 }, 'center'),
    ],
  },
  orbit: {
    name: 'Going round',
    art: 'grid',
    look: mosaic,
    make: ({ stack, say, hand, bit, orbit }) => [
      ...stack([hand('why we do it'), say('Say what you\nbelieve in. Big\nwords light up\nwhile someone\nreads along.')], LEFT, { middle: 360 }),
      bit('circle', 558, 150, 420, 0),
      ...SHAPES.map((name, i) => {
        const a = (i / SHAPES.length) * Math.PI * 2
        const size = 78
        return orbit(bit(name, 768 + Math.cos(a) * 146 - size / 2, 360 + Math.sin(a) * 146 - size / 2, size, 1 + (i % 4)), [768, 360])
      }),
      ...stack([hand('always moving', 30, 'center')], 768, { top: 630 }, 'center'),
    ],
  },
  choices: {
    name: 'Wobbly buttons',
    art: 'plain',
    look: { palette: 'ink', style: 'modern' },
    make: ({ stack, title, wobbly }) => [
      ...stack([title('Where to next?', 56, 'center')], MIDDLE, { top: 64 }, 'center'),
      ...['Our work', 'Say hi', 'Prices', 'Book a call', 'Our story', 'Ideas', 'Questions', 'Join us', 'Shop', 'News', 'Gallery', 'Visit us', 'Team', 'Events', 'Go', 'Contact'].flatMap(
        (words, i) => {
          const [column, row] = [i % 4, Math.floor(i / 4)]
          const kind = ([1, 4, 3, 2] as const)[(column + row) % 4]
          const block = wobbly(words, kind, [4, 3, 0, 2, 1][(column + row * 6) % 5], 196, kind === 4 ? 88 : 76)
          return arriving(block.at(164 + column * 232 - 98, 232 + row * 120 - block.height / 2), 'flip')
        },
      ),
    ],
  },
  scribble: {
    name: 'Scribble',
    art: 'scribble',
    look: { palette: 'cobalt', style: 'modern' },
    make: ({ stack, title }) => stack([title('Big words go\nright here', 104, 'center')], MIDDLE, { middle: 360 }, 'center'),
  },
  showcase: {
    name: 'Big picture',
    art: 'frame',
    look: { palette: 'cobalt', style: 'modern' },
    height: 860,
    make: ({ stack, title, text }) =>
      stack([title('See it for yourself', 64, 'center'), text('Put a picture of your own on top of this one.', 20, 'center')], MIDDLE, { top: 72 }, 'center'),
  },
  guide: {
    name: 'Steps that open',
    art: 'grid',
    look: mosaic,
    height: 800,
    make: ({ stack, title, text, folds, box, bit, button, wobbly }) => [
      ...stack([title('Your start, step by step', 54), text('Tap a step to open it, and again to close it.', 22)], LEFT, { top: 66 }),
      ...stack([folds(STEPS, 18, 384, [4, 2, 1, 3, 4])], LEFT, { top: 212 }),
      box(480, 212, 488, 408, 1),
      box(524, 256, 400, 320),
      ...stack([title('Hello', 44)], 556, { top: 292 }),
      ...wobbly('Start', 3, 0, 120, 50).at(556, 476),
      bit('circle', 742, 300, 152, 2),
      bit('arch', 706, 412, 116, 3),
      bit('star', 830, 434, 76, 0),
      ...stack([button('Try it now', false, 'ink')], 480, { top: 656 }),
    ],
  },
  headline: {
    name: 'Headline',
    art: 'grid',
    look: mosaic,
    height: 360,
    make: ({ stack, title, hand }) => stack([hand('and this is', 30, 'center'), title('What you get', 64, 'center')], MIDDLE, { middle: 200 }, 'center'),
  },
  feature: {
    name: 'Picture card',
    art: 'grid',
    look: mosaic,
    height: 600,
    make: ({ stack, title, text, lines, hand, box, bit, wobbly, orbit, nth }) => {
      const [name, about, more] = FEATURES[nth % FEATURES.length]
      const [x, y] = [743, 300]
      const pictures = [
        () => wobbly('Say hello', 1, 'card', 260, 112).at(x - 130, y - 56),
        () => [bit('flower', x - 188, y - 62, 124, 0), bit('star', x - 62, y - 62, 124, 'card'), bit('arch', x + 64, y - 62, 124, 'ink')],
        () => [
          bit('circle', x - 62, y - 62, 124, 0),
          ...(['star', 'leaf', 'flower'] as const).map((shape, i) => {
            const a = (i / 3) * Math.PI * 2 - 1
            return orbit(bit(shape, x + Math.cos(a) * 140 - 36, y + Math.sin(a) * 140 - 36, 72, (['card', 'ink', 2] as const)[i]), [x, y])
          }),
        ],
        () => [
          moving(bit('star', x - 184, y - 50, 128, 'card'), 'float'),
          moving(bit('circle', x - 54, y - 80, 112, 0), 'bounce'),
          moving(bit('arch', x + 84, y - 40, 96, 'ink'), 'wobble'),
        ],
        () => [
          ...[0, 1].map((i) => bit('rectangle', x - 78 + i * 130, y - 5, [26, 10], 1)),
          ...(['card', 2, 4] as const).map((color, i) => bit('rounded', x - 185 + i * 130, y - 55, [110, 110], color)),
          ...(['star', 'flower', 'arch'] as const).map((shape, i) => bit(shape, x - 162 + i * 130, y - 32, 64, i === 1 ? 'ink' : 0)),
        ],
      ]
      return [
        box(48, 30, 928, 540),
        box(524, 44, 438, 512, [2, 4, 1, 3, 0][nth % 5]),
        ...stack([hand(`${(nth % FEATURES.length) + 1} of ${FEATURES.length}`), title(name, 42), text(about, 20)], 88, { top: 80 }),
        ...stack([lines(more)], 88, { top: 410 }),
        ...pictures[nth % pictures.length](),
      ]
    },
  },
  tools: {
    name: 'Eight cards',
    art: 'grid',
    look: mosaic,
    make: ({ stack, title, text, hand, box, bit, on }) => [
      ...stack([hand('and there’s more'), title('Small things, big help', 52)], LEFT, { top: 36 }),
      ...TOOLS.flatMap(([name, about], i) => {
        const [left, top] = [LEFT + (i % 4) * 230, 164 + Math.floor(i / 4) * 264]
        const color = [4, 2, 1, 3, 3, 0, 2, 1][i]
        return [
          box(left, top, 222, 256, color),
          ...stack([title(name, 25, 'left', on(color)), text(about, 17, 'left', on(color))].map((block) => ({ ...block, gap: 8 })), left + 20, { top: top + 20 }),
          bit((['circle', 'slope', 'arch', 'square', 'leaf', 'flower', 'quarter', 'star'] as const)[i], left + 20, top + 160, 76, on(color)),
        ]
      }),
    ],
  },
  posters: {
    name: 'Posters',
    art: 'grid',
    look: mosaic,
    make: ({ stack, title, hand, box, bit, wobbly, lean, on }) => {
      const poster = (left: number, top: number, words: string, color: number, button: [string, number | 'card'], picture: Thing[], turn: number) =>
        lean([box(left, top, 292, 420, color), ...stack([title(words, 32, 'left', on(color))], left + 24, { top: top + 22 }), ...picture, ...wobbly(button[0], 3, button[1], 128, 52).at(left + 24, top + 348)], turn)
      return [
        ...stack([hand('start anywhere'), title('Things people love', 56)], LEFT, { top: 36 }),
        ...poster(50, 226, 'The corner\nbakery', 1, ['Order', 5], [bit('arch', 80, 376, 148, 'card'), bit('circle', 246, 372, 58, 5), bit('arch', 196, 446, 108, 2), bit('leaf', 102, 400, 50, 1)], -5),
        ...poster(366, 200, 'Loud on\nFriday', 5, ['Tickets', 2], [bit('star', 412, 336, 200, 2), bit('star', 588, 336, 48, 4), bit('star', 578, 494, 58, 1)], 0),
        ...poster(682, 226, 'Photos\nby you', 4, ['See more', 0], [bit('square', 708, 366, 124, 'card'), bit('slope', 722, 388, 86, 3), bit('square', 806, 420, 128, 0), bit('circle', 830, 444, 80, 1)], 5),
      ]
    },
  },
  plan: {
    name: 'The plan',
    art: 'arc',
    look: mosaic,
    make: ({ stack, title, lines, hand, box, lean, on }) => [
      ...stack([hand('the plan', 30, 'center'), title('What’s here, and what’s next', 52, 'center')], MIDDLE, { top: 44 }, 'center'),
      ...[
        { name: 'Now', middle: 184, top: 264, color: 0, turn: -14, more: 'What you do today\nWhat people like most\nWhere they find you' },
        { name: 'Next', middle: 512, top: 240, color: 1, turn: 0, more: 'What you are making\nWhen it is ready\nWho it is for' },
        { name: 'Later', middle: 840, top: 264, color: 2, turn: 14, more: 'What you dream of\nA second place\nSomething new' },
      ].flatMap(({ name, middle, top, color, turn, more }) =>
        lean(
          [
            box(middle - 127, top, 254, 300),
            box(middle - 117, top + 10, 234, 80, color),
            ...stack([title(name, 36, 'left', on(color))], middle - 97, { middle: top + 50 }),
            ...stack([lines(more, 18)], middle - 97, { top: top + 116 }),
          ],
          turn,
        ),
      ),
    ],
  },
  play: {
    name: 'Falling shapes',
    art: 'grid',
    look: mosaic,
    make: ({ stack, title, text, button, hand, box, bit, on }) => {
      const shapes = ['slope', 'arch', 'circle', 'flower', 'quarter', 'star', 'square', 'leaf'] as const
      const pile = [
        [528, 544], [606, 540], [690, 546], [772, 540], [858, 544],
        [560, 470], [650, 464], [738, 474], [822, 466],
        [604, 396], [706, 394], [788, 398],
        [662, 326],
      ]
      const turns = [0, 14, 0, 20, -12, 8, 24, -30, 16, -18, 12, 40, -8]
      return [
        box(LEFT, 70, 452, 560, 0),
        box(516, 70, 452, 560, 4),
        ...stack([title('Big, small,\nwild or calm', 48, 'left', on(0)), text('There is room for all of it here.', 20, 'left', on(0))], LEFT + 32, { top: 102 }),
        ...stack([button('Come and play', false, 'card')], LEFT + 32, { top: 536 }),
        ...stack([hand('tap them all', 30, 'left', 'ink')], 546, { top: 92 }),
        ...pile.map(([left, top], i) => ({
          ...bit(shapes[(i * 3) % shapes.length], left, top, 80, ([3, 2, 0, 1, 5, 'card'] as const)[i % 6]),
          turn: turns[i] || undefined,
          arrives: 'drop' as const,
          motion: (['bounce', 'wobble'] as const)[i % 2],
        })),
      ]
    },
  },
  questions: {
    name: 'Questions',
    art: 'grid',
    look: mosaic,
    make: ({ stack, title, folds }) => [
      ...stack([title('Good to know', 56)], LEFT, { top: 68 }),
      ...stack([folds(QUESTIONS, 19, 468)], 500, { top: 72 }),
    ],
  },
  finale: {
    name: 'Pixels',
    art: 'pixels',
    look: { palette: 'sky', style: 'modern' },
    height: 860,
    make: ({ stack, title, hand, button, box }) => [
      ...stack([title('Ready when\nyou are', 100, 'center')], MIDDLE, { top: 84 }, 'center'),
      box(292, 404, 440, 340),
      ...stack([title('Let’s talk', 52, 'center'), hand('tell us what you have in mind', 32, 'center'), button('Write to us', false, 'ink')].map((block) => ({ ...block, gap: 26 })), MIDDLE, { middle: 574 }, 'center'),
    ],
  },
  footer: {
    name: 'Footer',
    art: 'plain',
    look: { palette: 'sky', style: 'modern' },
    height: 420,
    make: ({ stack, title, text, bit }) => {
      const column = (left: number, [head, ...links]: string[]) =>
        stack([text(head, 16, 'left', 'ink'), ...links.map((link) => text(link, 18, 'left', 'ink'))].map((block) => ({ ...block, gap: 12 })), left, { top: 80 })
      return [
        bit('flower', LEFT, 78, 56, 0),
        ...stack([title('Your name', 34)], LEFT + 72, { middle: 106 }),
        ...stack([text('What you do, in one line.\nYour street and your town.', 18)], LEFT, { top: 178 }),
        ...column(500, ['Look around', 'Why us', 'How it works', 'What you get']),
        ...column(680, ['More', 'Favorites', 'What’s next', 'Questions']),
        ...column(840, ['Find us', 'Email', 'Phone', 'Instagram']),
        ...stack([text('© Your name. Made with care.', 15)], LEFT, { top: 350 }),
      ]
    },
  },
}
