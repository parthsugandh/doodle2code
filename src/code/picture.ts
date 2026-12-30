import type { Slide } from '../studio/site'
import { boxAround, type Thing } from '../studio/things'
import { writeFirstSlide, type Still } from './website'

export const [WIDE, TALL] = [1200, 630] // px; the shape that every chat app uses
const LIGHT = 290_000 // bytes; WhatsApp leaves out bigger pictures
const HTML = 'http://www.w3.org/1999/xhtml'

export type Picture = { file: Blob; about: string | undefined }

/**
 * A picture of the top of your first slide, for chat apps. A browser cannot make one of its own page,
 * but it can draw an SVG, and an SVG can have a page in it as long as nothing has to be loaded.
 */
export async function drawPicture(site: Parameters<typeof writeFirstSlide>[0]): Promise<Picture> {
  const still = await writeFirstSlide(site)
  const canvas = await paint(still, TALL, '#fff')
  for (const quality of [0.88, 0.76, 0.6, 0.4]) {
    const file = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality))
    if (!file) break
    if (file.size <= LIGHT || quality === 0.4) return { file, about: still.about }
  }
  throw new Error('Could not draw this slide')
}

export const ROOM = 60 // page units around it, for shadows and glow
export const LONGEST = 720 // page units

/** Only these things, as large as they go, on a picture you can see through. */
export async function drawThings(things: Thing[]): Promise<Blob> {
  const box = boxAround(things)
  const grow = LONGEST / Math.max(box.width, box.height)
  const height = Math.ceil(box.height * grow + 2 * ROOM)
  const slide: Slide = { id: 'logo', name: 'Logo', ground: 'empty', height, starts: true }
  const moved = things.map((thing): Thing => ({
    ...thing,
    slide: slide.id,
    x: (thing.x - box.left) * grow + ROOM,
    y: (thing.y - box.top) * grow + ROOM,
    scale: thing.scale * grow,
    motion: 'none',
    goesTo: null,
  }))
  const still = await writeFirstSlide({ slides: [slide], things: moved })
  still.css += '\nmain .slide { background: none !important; }'
  const canvas = await paint({ ...still, top: 0 }, Math.ceil((height * WIDE) / 1024))
  return new Promise((done, fail) => canvas.toBlob((file) => (file ? done(file) : fail(new Error('Could not draw this'))), 'image/png'))
}

async function paint(still: Still, height: number, back?: string): Promise<HTMLCanvasElement> {
  if (Object.keys(still.solids).length > 0) await stillSolids(still)
  const image = await asImage(still)
  const canvas = document.createElement('canvas')
  canvas.width = WIDE
  canvas.height = height
  const pen = canvas.getContext('2d')!
  // Safari says that it is ready before the fonts and photos are. A little later they are there.
  for (const wait of [0, 120, 380]) {
    await new Promise((done) => setTimeout(done, wait))
    pen.clearRect(0, 0, WIDE, height)
    if (back) {
      pen.fillStyle = back
      pen.fillRect(0, 0, WIDE, height)
    }
    pen.drawImage(image, 0, 0)
  }
  return canvas
}

async function asImage({ main, css, fonts, top, height }: Still): Promise<HTMLImageElement> {
  const page = document.implementation.createDocument(HTML, 'div')
  const style = page.createElementNS(HTML, 'style')
  // Nothing moves in a picture, and it is as wide as the picture itself.
  const still = `* { animation: none !important; transition: none !important; }
main { width: ${WIDE}px; margin-top: ${(-top * WIDE) / 1024}px; font-family: 'Hanken Grotesk', sans-serif; }
main .slide { --px: ${WIDE / 1024}px; }`
  style.textContent = `${fonts}\n${css}\n${still}`
  page.documentElement.append(style, page.importNode(main, true))
  const size = `width="${WIDE}" height="${Math.max(TALL, Math.ceil((height * WIDE) / 1024))}"`
  // eslint-disable-next-line no-control-regex -- a letter that XML does not know would break all of it
  const inside = new XMLSerializer().serializeToString(page.documentElement).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" ${size}><foreignObject x="0" y="0" ${size}>${inside}</foreignObject></svg>`
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await image.decode()
  return image
}

/** Three.js cannot work inside a picture, so every shape in 3D becomes a picture first. */
async function stillSolids({ main, css, fonts, solids }: Still) {
  const { can3D, show } = await import('../studio/solidStage')
  if (!can3D()) return
  const host = document.createElement('div')
  host.style.cssText = `position: fixed; top: 0; left: -9999px; width: ${WIDE}px; visibility: hidden`
  const room = host.attachShadow({ mode: 'open' }) // these styles are not for the app
  const [style, letters] = [document.createElement('style'), document.createElement('style')]
  style.textContent = css
  letters.textContent = fonts // a room of its own cannot bring fonts, so for a moment the app has them
  const shown = document.importNode(main, true)
  room.append(style, shown)
  document.head.append(letters)
  document.body.append(host)
  const stops: (() => void)[] = []
  try {
    const families = [...letters.sheet!.cssRules].flatMap((item) => (item instanceof CSSFontFaceRule ? item.style.getPropertyValue('font-family') : []))
    await Promise.allSettled([...new Set(families)].flatMap((family) => ['400', '600', '700'].map((weight) => document.fonts.load(`${weight} 20px ${family}`))))
    for (const [name, { wide }] of Object.entries(solids)) {
      const thing = shown.querySelector<HTMLElement>(`.${name}`)!
      const canvas = thing.querySelector('canvas')!
      const unit = (wide.spec.unit * thing.offsetWidth) / wide.across
      stops.push(show(canvas, thing.querySelector<HTMLElement>('.words'), { ...wide.spec, unit, detail: 1.5, moves: 'no' }).stop)
    }
    await new Promise((done) => setTimeout(done, 200)) // words around a shape take a moment
    for (const name of Object.keys(solids)) {
      const canvas = shown.querySelector<HTMLCanvasElement>(`.${name} canvas`)!
      const image = main.ownerDocument.createElement('img')
      image.src = canvas.toDataURL()
      image.setAttribute(
        'style',
        `position: absolute; top: 50%; left: 50%; width: ${canvas.offsetWidth}px; height: ${canvas.offsetHeight}px; max-width: none; translate: -50% -50%`,
      )
      main.querySelector(`.${name} canvas`)!.replaceWith(image)
      const words = shown.querySelector(`.${name} .words`)?.getAttribute('style') // they lie on the shape
      if (words) main.querySelector(`.${name} .words`)!.setAttribute('style', words)
    }
  } finally {
    stops.forEach((stop) => stop())
    host.remove()
    letters.remove()
  }
}
