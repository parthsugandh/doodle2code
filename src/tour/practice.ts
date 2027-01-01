import type { StrokeStyle } from '../draw/drawing'
import type { InkPoint } from '../ink/stroke'
import { circleAround } from '../motion/routes'
import { fontReady, type WordStyle } from '../studio/fonts'
import { sizeOfText } from '../studio/measure'
import { cutLogo, keepLogo, logoFrom } from '../studio/ownLogo'
import { keepNew } from '../studio/pictures'
import { SLIDE_HEIGHT, type Site, type Slide } from '../studio/site'
import { solidify } from '../studio/solids'
import { addStroke, copyThing, createContent, type Thing } from '../studio/things'
import type { AccountView } from '../studio/useSync'

/** The slides of the website you practice on. */
export const SLIDES = { home: 'slide-1', about: 'slide-2', contact: 'slide-3', yours: 'slide-4' }
export type SlideName = keyof typeof SLIDES

/** What lies on its first slide. */
export type ThingName = 'heading' | 'text' | 'questions' | 'button' | 'star' | 'ball' | 'picture'
export type Practice = { site: Site; things: Record<ThingName, number>; photo: File }

const WEBSITES = { open: 'practice', other: 'practice-2' }
const PEN: StrokeStyle = { color: '#0f2ef1', size: 7, thinning: 0.6 }
const round = { left: 84, top: 306, width: 236, height: 92 }

/** A line that a hand could have drawn: never quite straight. */
function byHand(points: [x: number, y: number][]): InkPoint[] {
  return points.map(([x, y], i) => [x + Math.sin(i * 0.31) * 1.6, y + Math.cos(i * 0.23) * 1.6, 0.5])
}

/** All around a middle; how far from it depends on the way you look. */
function around([x, y]: [number, number], far: (turn: number) => [across: number, down: number]): [number, number][] {
  return Array.from({ length: 121 }, (_, i) => {
    const turn = (i / 120) * Math.PI * 2 - Math.PI / 2
    const [across, down] = far(turn)
    return [x + Math.cos(turn) * across, y + Math.sin(turn) * down]
  })
}

function starAround([x, y]: [number, number], size: number): [number, number][] {
  const tips = Array.from({ length: 11 }, (_, i): [number, number] => {
    const [turn, far] = [(i / 10) * Math.PI * 2 - Math.PI / 2, i % 2 ? size * 0.5 : size]
    return [x + Math.cos(turn) * far, y + Math.sin(turn) * far]
  })
  return tips.slice(1).flatMap(([toX, toY], i) => {
    const [fromX, fromY] = tips[i]
    return Array.from({ length: 12 }, (_, n): [number, number] => [fromX + ((toX - fromX) * n) / 12, fromY + ((toY - fromY) * n) / 12])
  })
}

const drawn = (points: InkPoint[], style: StrokeStyle, slide: string, part: Partial<Thing>): Thing => ({
  ...addStroke([], null, points, style, 'smooth', slide).things[0],
  ...part,
})

/** A rounded box around a spot, as somebody may draw it. For when you go on without drawing one. */
export function exampleBox(slide: string): InkPoint[] {
  const { width, height } = round
  const [x, y] = [512, 300]
  // Almost a rectangle, with soft corners.
  const box = around([x, y], (turn) => {
    const [c, s] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))]
    const by = 1 / (c ** 5 + s ** 5) ** (1 / 5)
    return [(by * width) / 2, (by * height) / 2]
  })
  return slide ? byHand(box) : []
}

/** A small mountain view, painted here so that nothing has to be downloaded. */
async function paint(draw: (pen: CanvasRenderingContext2D) => void, width: number, height: number): Promise<Blob> {
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  draw(canvas.getContext('2d')!)
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not paint this'))), 'image/png'))
}

function paintView(pen: CanvasRenderingContext2D) {
  const shape = (color: string, path: string) => {
    pen.fillStyle = color
    pen.fill(new Path2D(path))
  }
  shape('#9ad7f5', 'M0 0H680V440H0Z')
  shape('#ffd23f', 'M500 130m-58 0a58 58 0 1 0 116 0a58 58 0 1 0 -116 0')
  shape('#0f2ef1', 'M-20 440L190 120L400 440Z')
  shape('#3f5bff', 'M250 440L440 210L640 440Z')
  shape('#fff', 'M190 120L148 184L176 174L196 196L218 172L232 184Z')
  shape('#2fbf8f', 'M0 380C160 330 330 400 680 350V440H0Z')
}

function paintLogo(pen: CanvasRenderingContext2D) {
  pen.fillStyle = '#fff'
  pen.fillRect(0, 0, 420, 420)
  const shape = (color: string, path: string) => {
    pen.fillStyle = color
    pen.fill(new Path2D(path))
  }
  shape('#f2664f', 'M70 350V190a140 140 0 0 1 280 0V350Z')
  shape('#ffd23f', 'M210 130m-44 0a44 44 0 1 0 88 0a44 44 0 1 0 -88 0')
  shape('#101010', 'M150 350V270a60 60 0 0 1 120 0V350Z')
}

const words = (text: string, look: WordStyle, slide: string, left: number, top: number): Thing => {
  const size = sizeOfText({ ...look, text })
  return createContent({ type: 'text', text, color: '#101418', ...look, ...size }, slide, [left + size.width / 2, top + size.height / 2])
}

const QUESTIONS = 'Is this my real website?\nNo, it is only here to practice.\n\nCan I break something?\nNothing at all.'

/** Words are measured inside the app. The practice website is made before the app is there, so it gets a room of its own. */
async function inRoom<T>(make: () => Promise<T>): Promise<T> {
  if (document.querySelector('.studio')) return make()
  const room = Object.assign(document.createElement('div'), { className: 'studio' })
  room.setAttribute('aria-hidden', 'true')
  Object.assign(room.style, { position: 'fixed', left: '-10000px', top: '0', visibility: 'hidden', pointerEvents: 'none' })
  document.body.append(room)
  try {
    return await make()
  } finally {
    room.remove()
  }
}

/** Something that may take long, such as making the logo, is left out rather than waited for. */
const inTime = <T>(work: Promise<T>, ms: number): Promise<T | undefined> =>
  Promise.race([work, new Promise<undefined>((done) => setTimeout(() => done(undefined), ms))])

/** A website with one of everything, made in the same way as you would make it. */
export const makePractice = () => inRoom(makeIt)

async function makeIt(): Promise<Practice> {
  const { home, about, contact, yours } = SLIDES
  const [title, body]: WordStyle[] = [{ font: 'heading', face: 'hanken', size: 60 }, { font: 'body', face: 'hanken', size: 22 }]
  const folded: WordStyle = { ...body, size: 20, room: 420, folds: {} as WordStyle['folds'] }
  // Without the fonts the words would be measured wrongly. Without the internet they are still fine to practice on.
  await inTime(Promise.all([title, body].map((look) => fontReady({ ...look, text: 'Aa' }).catch(() => {}))), 2500)
  const [view, mark] = await Promise.all([paint(paintView, 680, 440), paint(paintLogo, 420, 420)])
  const picture = await keepNew(view, 680, 440)
  const slide = (id: string, name: string, part: Partial<Slide> = {}): Slide => ({ id, name, ground: 'empty', height: SLIDE_HEIGHT, starts: false, ...part })

  const made: Record<ThingName, Thing> = {
    picture: createContent({ type: 'picture', file: picture.file, about: '', behind: false, width: 360, height: 233 }, home, [780, 230]),
    heading: words('Draw your idea', title, home, 84, 96),
    text: words('A small website to practice on.', body, home, 84, 196),
    questions: words(QUESTIONS, folded, home, 84, 470),
    button: drawn(
      byHand(
        around([round.left + round.width / 2, round.top + round.height / 2], (turn) => {
          const [c, s] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))]
          const by = 1 / (c ** 5 + s ** 5) ** (1 / 5)
          return [(by * round.width) / 2, (by * round.height) / 2]
        }),
      ),
      PEN,
      home,
      { kind: 'button', words: 'Say hello', fill: PEN.color, goesTo: contact },
    ),
    star: drawn(byHand(starAround([640, 520], 78)), { ...PEN, color: '#e9a820' }, home, { kind: 'icon', fill: '#ffd23f' }),
    ball: solidify(drawn(byHand(around([880, 520], () => [86, 86])), { ...PEN, color: '#f2664f' }, home, { kind: 'icon', fill: '#f2664f' }), 'ball'),
  }
  made.star = { ...made.star, route: circleAround([640, 470], [640, 520]) }
  const hello = words('Come and say hello', title, contact, 84, 120)
  const mosaic = { palette: 'blue', style: 'modern', art: 'plain' } as const
  const site: Site = {
    name: 'Practice website',
    slides: [
      slide(home, 'Home', { starts: true, design: mosaic }),
      slide(about, 'About', { ground: 'top', menu: true }),
      slide(contact, 'Contact', { menu: true, design: { ...mosaic, art: 'strip' } }),
      slide(yours, 'Try it', { design: mosaic }),
    ],
    things: [...Object.values(made), hello],
  }
  const { route: _, ...still } = made.star
  const parts = [copyThing(still, home)]
  // The star as a logo, or else the little house that is painted here.
  const house = () => cutLogo(mark).then((cut) => keepLogo(cut)).then(({ logo }) => logo, () => undefined)
  const logo = await inTime(logoFrom(parts).then((cut) => keepLogo(cut, parts)).then(({ logo }) => logo, house), 4000)
  const things = Object.fromEntries(Object.entries(made).map(([name, { id }]) => [name, id])) as Record<ThingName, number>
  return { site: { ...site, ...(logo && { logo }) }, things, photo: new File([mark], 'house.png', { type: 'image/png' }) }
}

const never = () => new Promise<never>(() => {})

/** An account that only looks like one. Nothing in it reaches the real one, whatever you press. */
export function pretendAccount(email: string, site: Site, redraw: () => void): AccountView {
  const now = new Date().toISOString()
  const hour = new Date(Date.now() - 3_600_000).toISOString()
  const older: Site = { ...site, things: site.things.slice(0, 3) }
  const open = { id: WEBSITES.open, name: 'Practice website', updated: now, link: 'practice', short: 'your-short-name' }
  const view: AccountView = {
    email,
    initial: email[0].toUpperCase(),
    status: 'saved',
    rows: [open, { id: WEBSITES.other, name: 'Another website', updated: hour }],
    open: WEBSITES.open,
    name: open.name,
    onOpen: async () => false,
    onBegin: async () => false,
    onRename: async (id, name) => {
      view.rows = view.rows.map((row) => (row.id === id ? { ...row, name } : row))
      redraw()
      return true
    },
    onLogo: async () => false,
    onRemove: async (id) => {
      view.rows = view.rows.filter((row) => row.id !== id)
      redraw()
      return true
    },
    onShare: async () => true,
    onNameLink: async () => 'done',
    onShowInChat: async () => {},
    onOlder: async () => ({ at: hour, site: older }),
    onKeepNow: async () => true,
    onLeave: async () => true,
    onLogOut: never,
    onDownload: never,
    onDelete: never,
  }
  return view
}
