import { create } from 'fontkit'
import { allFaces, closestFaces, inRange, offBy, type Face } from '../code/letters'
import { moveShape, newId, readPath, type Shape } from '../shape/vector'

type Font = Extract<ReturnType<typeof create>, { layout: unknown }>
/** Something the browser wrote with a font that is not a file here, such as an emoji. */
export class NoOutline extends Error {}

const SLANT = 0.25 // how far the browser leans letters over when a font has no italic
const fonts = new Map<string, Promise<Font>>()

function open(face: Face, weight: number): Promise<Font> {
  // A file with every weight in it is opened once, and made bold after that.
  const key = `${face.family}|${face.weight}|${face.italic}|${face.range}`
  const known = fonts.get(key)
  const plain = known ?? face.get().then((bytes) => create(bytes) as Font)
  if (!known) fonts.set(key, plain)
  return plain.then((font) => (font.variationAxes?.wght ? (font.getVariation({ wght: weight }) as Font) : font))
}

const pen = () => (ruler ??= document.createElement('canvas').getContext('2d')!)
let ruler: CanvasRenderingContext2D | undefined

/** Letters next to each other, on one line and from one font file. */
type Run = { text: string; face: Face; family: string; left: number; right: number; top: number; height: number }

/**
 * The letters of a text on the screen, each as a shape in screen pixels. Where they are comes from the
 * browser, so every line breaks where you saw it break. Their outlines come from the font itself.
 */
export async function outlinesOf(node: Text): Promise<Shape[]> {
  const words = node.data
  const element = node.parentElement!
  const look = getComputedStyle(element)
  const [weight, italic] = [Number(look.fontWeight), look.fontStyle !== 'normal']
  const families = look.fontFamily.split(',').map((name) => name.trim().replace(/["']/g, ''))
  const all = await allFaces()
  const choices = families.map((family) => ({ family, faces: closestFaces(all, { family, weight, italic }) }))

  // How big the letters are on the screen: the slide can be zoomed.
  const zoom = zoomOf(element)
  const size = parseFloat(look.fontSize) * zoom
  const room = (parseFloat(look.letterSpacing) || 0) * zoom
  const runs: Run[] = []
  const range = document.createRange()
  for (const { segment: letter, index } of new Intl.Segmenter().segment(words)) {
    range.setStart(node, index)
    range.setEnd(node, index + letter.length)
    const place = range.getClientRects()[0]
    if (!place || (place.width === 0 && !letter.trim())) continue
    const last = runs.at(-1)
    const onLine = last && Math.abs(last.top - place.top) < place.height / 2
    if (!letter.trim()) {
      if (onLine) [last.text, last.right] = [last.text + letter, place.right]
      continue
    }
    const choice = choices.find((one) => one.faces.some((face) => inRange(face.range, letter)))
    const face = choice?.faces.find((one) => inRange(one.range, letter))
    if (!choice || !face) throw new NoOutline(letter)
    if (onLine && last.face === face) {
      last.text += letter
      last.left = Math.min(last.left, place.left)
      last.right = Math.max(last.right, place.right)
    } else runs.push({ text: letter, face, family: choice.family, left: place.left, right: place.right, top: place.top, height: place.height })
  }

  const color = look.color
  const shapes: Shape[] = []
  for (const run of runs) {
    const font = await open(run.face, weight)
    const per = size / font.unitsPerEm
    // Letters with room between them never melt together, as in a browser.
    const { glyphs, positions } = font.layout(run.text, room ? { liga: false, clig: false } : {})
    if (glyphs.some((glyph) => glyph.id === 0)) throw new NoOutline(run.text)
    pen().font = `${look.fontStyle} ${look.fontWeight} 100px ${look.fontFamily}`
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen().measureText('x')
    const base = run.top + run.height * (up / (up + down))
    const wide = positions.reduce((sum, { xAdvance }) => sum + xAdvance * per + room, 0)
    // Browsers round a little here and there. Spread over the line, it ends where you saw it end.
    const off = (run.right - run.left - wide) / glyphs.length
    const extra = Math.abs(off) < size * 0.05 ? off : 0
    const lean = italic && !run.face.italic ? SLANT : 0
    const bold = offBy(run.face.weight, weight) >= 200 && weight >= 600 ? size / 30 : 0 // a font without a bold
    let x = run.left
    glyphs.forEach((glyph, i) => {
      const { xAdvance, xOffset, yOffset } = positions[i]
      const d = glyph.path.toSVG()
      const [left, bottom] = [x + xOffset * per, base - yOffset * per]
      x += xAdvance * per + room + extra
      const lines = d ? readPath(d).map((line) => ({ ...line, closed: true })) : []
      if (lines.length === 0) return
      const shape: Shape = { id: newId(), lines, fill: color, stroke: bold ? color : null, width: bold }
      shapes.push(moveShape(shape, ([px, py]) => [left + (px + py * lean) * per, bottom - py * per]))
    })
    const drawn = look.textDecorationLine
    const bar = (middle: number) => {
      const [a, b] = [middle - size * 0.03, middle + size * 0.03]
      shapes.push({ id: newId(), lines: readPath(`M${run.left} ${a}H${run.right}V${b}H${run.left}Z`), fill: color, stroke: null, width: 0 })
    }
    if (drawn.includes('underline')) bar(base + size * 0.17)
    if (drawn.includes('line-through')) bar(base - size * 0.27)
  }
  return shapes
}

/** How many screen pixels one of its own is. */
export function zoomOf(element: Element): number {
  const own = element.closest<HTMLElement>('.text, .words, .canvas') ?? (element as HTMLElement)
  return own.offsetWidth > 0 ? own.getBoundingClientRect().width / own.offsetWidth : 1
}
