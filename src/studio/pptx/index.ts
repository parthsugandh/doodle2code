import type { PdfPage } from '../pdf'
import { PAGE_WIDTH, type Written } from '../site'
import { change, cssOf, type Rgb } from './colors'
import { amount, colorIn, Deck, isOff, isOn, kid, kids, paletteOf, type Palette, type Part } from './deck'
import { measure, outlines, type Shape } from './geometry'
import { castShadow, fillIn, fillWith, noShadow, strokeWith, type Box, type Fill } from './paint'
import shapes from './shapes.json'
import { drawWords, layWords, type Words } from './words'

/**
 * Opens a PowerPoint, the same way as a PDF: each slide becomes a picture without its words, and the words come
 * next to it as text that you can change. This only loads when you choose one, and nothing leaves your device.
 */
const SHARP = 2048 // px, how wide a slide is drawn
const MOST_PIXELS = 8_000_000

export type PptxRead = {
  pages: PdfPage[]
  left: number // slides there was no room for
  missing: boolean // whether something could not come along, such as a chart
}

export async function readPptx(file: File, most: number, own: string[], onPage: (page: number, of: number) => void): Promise<PptxRead> {
  const deck = new Deck(await file.arrayBuffer(), file.name)
  try {
    const main = await deck.main()
    const size = kid(main.root, 'sldSz')
    const [wide, tall] = [amount(size, 'cx') || 12_192_000, amount(size, 'cy') || 6_858_000]
    const paths = kids(kid(main.root, 'sldIdLst'), 'sldId').flatMap((el) => main.find(el, 'id') ?? [])
    const slides: Part[] = []
    for (const path of paths) {
      const slide = await deck.part(path)
      if (!isOff(slide.root, 'show')) slides.push(slide)
    }
    if (slides.length === 0) slides.push(...(await slidesOfLayouts(deck, main)))
    if (slides.length === 0) throw new Error('No slides')
    const count = Math.min(slides.length, most)
    const pages: PdfPage[] = []
    let missing = false
    for (const [i, slide] of slides.slice(0, count).entries()) {
      onPage(i + 1, count)
      const page = new Page(deck, main, own, wide, tall)
      pages.push(await page.read(slide))
      missing ||= page.missing
    }
    return { pages, left: slides.length - count, missing }
  } finally {
    await deck.close()
  }
}

/** Some templates have no slides yet, only what they could look like. Each of those then becomes a slide. */
async function slidesOfLayouts(deck: Deck, main: Part): Promise<Part[]> {
  const slides: Part[] = []
  for (const id of kids(kid(main.root, 'sldMasterIdLst'), 'sldMasterId')) {
    const master = await deck.part(main.find(id, 'id') ?? '')
    for (const layoutId of kids(kid(master.root, 'sldLayoutIdLst'), 'sldLayoutId')) {
      const path = master.find(layoutId, 'id') ?? ''
      const layout = await deck.part(path)
      const root = document.createElementNS('', 'sld')
      root.append(...kids(layout.root, 'cSld').map((el) => el.cloneNode(true)))
      kid(root, 'cSld', 'bg')?.remove()
      const tree = kid(root, 'cSld', 'spTree')
      for (const el of kids(tree)) if (!holderOf(el)) el.remove()
      // Its words only say what to do, such as "Click to add a title".
      for (const p of [...(tree?.getElementsByTagName('*') ?? [])].filter((el) => el.localName === 'p')) p.replaceChildren()
      slides.push({ ...layout, root, byKind: (kind) => (kind === 'slideLayout' ? path : layout.byKind(kind)) })
    }
  }
  return slides
}

/** What says that a shape is a place for a title, a text and so on. */
const holderOf = (el: Element) => kids(el).flatMap((k) => kid(k, 'nvPr', 'ph') ?? [])[0]

type Source = { el: Element; part: Part }
/** From where a group counts, and how much it is stretched. */
type Frame = { x: number; y: number; sx: number; sy: number }
type Placed = Box & { turn: number; flipX: boolean; flipY: boolean }

const USUAL_TABLE = '{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}' // the one you get when you do not choose

class Page {
  missing = false
  #deck: Deck
  #main: Part
  #own: string[]
  #unit: number // from the unit of PowerPoint to that of the page
  #scale: number // and from there to the picture
  #wide: number
  #tall: number
  #pen: CanvasRenderingContext2D
  #words: Written[] = []
  #free: (() => Promise<void>)[] = [] // places for words that nobody has filled in yet
  #theme: Element | null = null
  #palette!: Palette
  #master!: Part
  #layout!: Part

  constructor(deck: Deck, main: Part, own: string[], wide: number, tall: number) {
    ;[this.#deck, this.#main, this.#own] = [deck, main, own]
    this.#unit = PAGE_WIDTH / wide
    ;[this.#wide, this.#tall] = [PAGE_WIDTH, tall * this.#unit]
    this.#scale = Math.min(SHARP / PAGE_WIDTH, Math.sqrt(MOST_PIXELS / (this.#wide * this.#tall)))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(this.#wide * this.#scale)
    canvas.height = Math.round(this.#tall * this.#scale)
    this.#pen = canvas.getContext('2d')!
    this.#pen.scale(this.#scale, this.#scale)
  }

  async read(slide: Part): Promise<PdfPage> {
    this.#layout = await this.#deck.part(slide.byKind('slideLayout')!)
    this.#master = await this.#deck.part(this.#layout.byKind('slideMaster')!)
    const theme = await this.#deck.part(this.#master.byKind('theme')!)
    this.#theme = kid(theme.root, 'themeElements')
    const map = [slide, this.#layout].map((p) => kid(p.root, 'clrMapOvr', 'overrideClrMapping')).find((el) => el)
    this.#palette = paletteOf(theme.root, map ?? kid(this.#master.root, 'clrMap'))

    await this.#ground([slide, this.#layout, this.#master], theme)
    const all = { x: 0, y: 0, sx: 1, sy: 1 }
    const inherits = !isOff(slide.root, 'showMasterSp')
    if (inherits && !isOff(this.#layout.root, 'showMasterSp')) await this.#tree(this.#master, all)
    if (inherits) await this.#tree(this.#layout, all)
    const shared = this.#words.length
    await this.#tree(slide, all)
    // A template can be all places and no words. Then there is something to change in each of them.
    if (this.#words.length === shared) for (const fill of this.#free) await fill()

    const { canvas } = this.#pen
    const picture = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/jpeg', 0.92),
    )
    const page = { picture, width: canvas.width, height: canvas.height, words: this.#words }
    canvas.width = canvas.height = 0 // Safari only then gives the memory back
    return page
  }

  async #ground(parts: Part[], theme: Part) {
    const pen = this.#pen
    pen.fillStyle = '#fff'
    pen.fillRect(0, 0, this.#wide, this.#tall)
    const part = parts.find((p) => kid(p.root, 'cSld', 'bg'))
    if (!part) return
    const said = kid(part.root, 'cSld', 'bg')
    const own = fillIn(kid(said, 'bgPr'))
    const style = kid(said, 'bgRef')
    const fill = own ? { el: own, part, palette: this.#palette } : this.#styled(style, theme)
    const box = { x: 0, y: 0, w: this.#wide, h: this.#tall }
    if (fill && !(await fillWith(pen, fill, whole(box), box, this.#deck, this.#unit))) this.missing = true
  }

  /** A fill from the theme, by its number, in the color that is asked for. */
  #styled(ref: Element | null, part: Part): Fill | undefined {
    const number = amount(ref, 'idx') ?? 0
    const list = kid(this.#theme, 'fmtScheme', number > 1000 ? 'bgFillStyleLst' : 'fillStyleLst')
    const el = kids(list)[(number > 1000 ? number - 1000 : number) - 1]
    return el && { el, part, palette: this.#open(ref) }
  }
  #open = (ref: Element | null): Palette => ({ ...this.#palette, open: colorIn(ref, this.#palette) })

  async #tree(part: Part, frame: Frame) {
    const isSlide = part.root.localName === 'sld'
    for (const el of kids(kid(part.root, 'cSld', 'spTree'))) await this.#thing(el, part, frame, isSlide)
  }

  async #thing(el: Element, part: Part, frame: Frame, isSlide: boolean, groupFill?: Fill): Promise<void> {
    if (el.localName === 'AlternateContent') {
      const other = kids(kid(el, 'Fallback')).length > 0 ? kid(el, 'Fallback') : kid(el, 'Choice')
      for (const inside of kids(other)) await this.#thing(inside, part, frame, isSlide, groupFill)
      return
    }
    const about = kids(el).find((k) => /^nv.*Pr$/.test(k.localName)) ?? null
    if (isOn(kid(about, 'cNvPr'), 'hidden')) return
    const holder = kid(about, 'nvPr', 'ph')
    // On what slides share, these only say where something goes.
    if (holder && (!isSlide || holder.getAttribute('type') === 'sldNum')) return
    const source = { el, part }
    if (el.localName === 'grpSp') await this.#group(source, frame, isSlide, groupFill)
    else if (['sp', 'pic', 'cxnSp'].includes(el.localName)) await this.#shape(source, holder, frame, groupFill)
    else if (el.localName === 'graphicFrame') await this.#graphic(source, frame, isSlide)
  }

  #place(xfrm: Element | null, { x, y, sx, sy }: Frame): Placed | null {
    const [off, ext] = [kid(xfrm, 'off'), kid(xfrm, 'ext')]
    if (!off || !ext) return null
    const [cx, cy] = [amount(ext, 'cx') ?? 0, amount(ext, 'cy') ?? 0]
    const turn = ((amount(xfrm, 'rot') ?? 0) / 21_600_000) * 360
    // A group stretches something on its side the other way around.
    const onSide = Math.abs((((turn % 180) + 180) % 180) - 90) < 45
    const [w, h] = onSide ? [cx * sy, cy * sx] : [cx * sx, cy * sy]
    const middle = [((amount(off, 'x') ?? 0) + cx / 2 - x) * sx, ((amount(off, 'y') ?? 0) + cy / 2 - y) * sy]
    return {
      x: (middle[0] - w / 2) * this.#unit,
      y: (middle[1] - h / 2) * this.#unit,
      w: w * this.#unit,
      h: h * this.#unit,
      turn,
      flipX: isOn(xfrm, 'flipH'),
      flipY: isOn(xfrm, 'flipV'),
    }
  }

  /** From here, the left top of the thing is where counting starts. */
  #enter({ x, y, w, h, turn, flipX, flipY }: Placed) {
    this.#pen.translate(x + w / 2, y + h / 2)
    this.#pen.rotate((turn * Math.PI) / 180)
    this.#pen.scale(flipX ? -1 : 1, flipY ? -1 : 1)
    this.#pen.translate(-w / 2, -h / 2)
  }

  async #group({ el, part }: Source, frame: Frame, isSlide: boolean, groupFill?: Fill) {
    const says = kid(el, 'grpSpPr')
    const xfrm = kid(says, 'xfrm')
    const placed = this.#place(xfrm, frame)
    const own = fillIn(says)
    const fill = own && own.localName !== 'grpFill' ? { el: own, part, palette: this.#palette } : groupFill
    let inside = frame
    this.#pen.save()
    if (placed) {
      this.#enter(placed)
      const [off, ext] = [kid(xfrm, 'chOff'), kid(xfrm, 'chExt')]
      const stretch = (size: number, name: string, usual: number) => size / this.#unit / (amount(ext, name) || usual || 1)
      inside = {
        x: amount(off, 'x') ?? 0,
        y: amount(off, 'y') ?? 0,
        sx: stretch(placed.w, 'cx', placed.w / this.#unit) || 1,
        sy: stretch(placed.h, 'cy', placed.h / this.#unit) || 1,
      }
    }
    for (const one of kids(el)) await this.#thing(one, part, inside, isSlide, fill)
    this.#pen.restore()
  }

  /** What a shape leaves open is said by the same place on the layout, and then on the master. */
  #sameOn(holder: Element | null): Source[] {
    if (!holder) return []
    const kind = (el: Element) => el.getAttribute('type') ?? 'obj'
    const family = (type: string) => (/title/i.test(type) ? 'title' : ['dt', 'ftr', 'sldNum'].includes(type) ? type : 'body')
    const find = (part: Part, fits: (ph: Element) => boolean) => {
      for (const el of kids(kid(part.root, 'cSld', 'spTree'))) {
        const ph = holderOf(el)
        if (ph && fits(ph)) return { el, part }
      }
    }
    const number = holder.getAttribute('idx')
    const onLayout =
      (number && find(this.#layout, (ph) => ph.getAttribute('idx') === number)) ||
      find(this.#layout, (ph) => kind(ph) === kind(holder)) ||
      (family(kind(holder)) === 'title' && find(this.#layout, (ph) => family(kind(ph)) === 'title'))
    const type = kind(holder.hasAttribute('type') || !onLayout ? holder : (holderOf(onLayout.el) ?? holder))
    const onMaster = find(this.#master, (ph) => family(kind(ph)) === family(type))
    return [onLayout, onMaster].filter((s): s is Source => Boolean(s))
  }

  async #shape(source: Source, holder: Element | null, frame: Frame, groupFill?: Fill) {
    const { el, part } = source
    const chain = [source, ...this.#sameOn(holder)]
    const looks = chain.flatMap((s) => {
      const found = kid(s.el, 'spPr')
      return found ? [{ el: found, part: s.part }] : []
    })
    const placed = looks.map((s) => this.#place(kid(s.el, 'xfrm'), frame)).find((p) => p)
    if (!placed) return
    const [style, pen, unit] = [kid(el, 'style'), this.#pen, this.#unit]
    const box = { x: 0, y: 0, w: placed.w, h: placed.h }
    const [realW, realH] = [placed.w / unit, placed.h / unit]
    const { shape, pulled } = shapeOf(looks.map((s) => s.el))
    const lines = outlines(shape, realW, realH, pulled, unit)
    const palette = this.#palette

    pen.save()
    this.#enter(placed)
    // First what it is filled with.
    let fill: Fill | undefined
    if (el.localName === 'pic') {
      const found = kid(el, 'blipFill')
      if (found) fill = { el: found, part, palette }
      const under = fillIn(looks[0].el)
      if (under) await fillWith(pen, { el: under, part, palette }, whole(box), box, this.#deck, unit)
    } else {
      const said = looks.find((s) => fillIn(s.el))
      fill = said ? { el: fillIn(said.el)!, part: said.part, palette } : this.#styled(kid(style, 'fillRef'), this.#master)
      if (fill?.el.localName === 'grpFill') fill = groupFill
    }
    const effects = looks.map((s) => kid(s.el, 'effectLst')).find((e) => e) ?? null
    const number = amount(kid(style, 'effectRef'), 'idx') ?? 0
    const themed = kid(kids(kid(this.#theme, 'fmtScheme', 'effectStyleLst'))[number - 1], 'effectLst')
    castShadow(pen, effects ?? themed, effects ? palette : this.#open(kid(style, 'effectRef')), unit, this.#scale)
    const hasFill = fill !== undefined && fill.el.localName !== 'noFill' && el.localName !== 'cxnSp'
    if (hasFill) {
      for (const line of lines) {
        if (line.fill === 'none') continue
        const path = new Path2D(line.d)
        if (!(await fillWith(pen, fill!, path, box, this.#deck, unit))) this.missing = true
        noShadow(pen)
        shade(pen, line.fill, path)
      }
    }
    // Then the line around it.
    const ref = kid(style, 'lnRef')
    const usual = kids(kid(this.#theme, 'fmtScheme', 'lnStyleLst'))[(amount(ref, 'idx') ?? 0) - 1]
    const drawn: Fill[] = looks.flatMap((s) => {
      const line = kid(s.el, 'ln')
      return line ? [{ el: line, part: s.part, palette }] : []
    })
    if (usual) drawn.push({ el: usual, part, palette: this.#open(ref) })
    if (drawn.length > 0) {
      for (const line of lines) if (line.stroke) strokeWith(pen, drawn, new Path2D(line.d), line.ends, box, unit)
    }
    noShadow(pen)
    pen.restore()

    const body = kid(el, 'txBody')
    if (!body) return
    const value = measure(shape, realW, realH, pulled)
    const [l, t, r, b] = (shape.room ?? ['l', 't', 'r', 'b']).map((word) => value(word) * unit)
    const own = kid(el, 'txXfrm') // only in a SmartArt
    const text = own ? this.#place(own, frame) : null
    const write = (words: Element) =>
      this.#text(
        text ? { ...text, turn: text.turn + (amount(kid(looks[0].el, 'xfrm'), 'rot') ? placed.turn : 0) } : placed,
        text ? { left: 0, top: 0, width: text.w, height: text.h } : { left: l, top: t, width: r - l, height: b - t },
        {
          body: words,
          frames: chain.flatMap((s) => kid(s.el, 'txBody', 'bodyPr') ?? []),
          styles: chain.flatMap((s) => kid(s.el, 'txBody', 'lstStyle') ?? []),
          usual: this.#usualStyles(holder, chain),
          fonts: kid(this.#theme, 'fontScheme'),
          palette,
          color: colorIn(kid(style, 'fontRef'), palette),
        },
      )
    const example = holder && !kids(body, 'p').some((p) => kid(p, 'r') ?? kid(p, 'fld')) && exampleFor(holder, chain)
    if (!example) return write(body)
    const at = pen.getTransform()
    this.#free.push(async () => {
      pen.save()
      pen.setTransform(at) // it can be in a group
      await write(withWords(body, example))
      pen.restore()
    })
  }

  #usualStyles(holder: Element | null, chain: Source[]): Element[] {
    const types = chain.flatMap((s) => holderOf(s.el)?.getAttribute('type') ?? [])
    const kind = !holder ? 'otherStyle' : types.some((t) => /title$/i.test(t) && t !== 'subTitle') ? 'titleStyle' : 'bodyStyle'
    const usual = kid(this.#main.root, 'defaultTextStyle')
    const master = kid(this.#master.root, 'txStyles', kind)
    return (holder ? [master, usual] : [usual, master]).filter((s) => s !== null)
  }

  /** Words that stand up straight become text. The rest is drawn. */
  async #text(placed: Placed, room: Words['room'], words: Omit<Words, 'room'>) {
    const pen = this.#pen
    const way = words.frames.map((f) => f.getAttribute('vert')).find((v) => v) ?? 'horz'
    pen.save()
    // Words are never mirrored, only turned upside down.
    this.#enter({ ...placed, turn: placed.turn + (placed.flipY ? 180 : 0), flipX: false, flipY: false })
    let inside = room
    if (way !== 'horz') {
      const up = way === 'vert270'
      pen.translate(room.left + (up ? 0 : room.width), room.top + (up ? room.height : 0))
      pen.rotate(up ? -Math.PI / 2 : Math.PI / 2)
      inside = { left: 0, top: 0, width: room.height, height: room.width }
    }
    const { a, b, c, d, e, f } = pen.getTransform()
    const straight = a > 0 && d > 0 && Math.abs(b) < 0.01 * a && Math.abs(c) < 0.01 * d
    for (const block of await layWords({ ...words, room: inside }, this.#own, this.#unit)) {
      if (!straight) {
        drawWords(pen, block)
        continue
      }
      const { content, left, top } = block
      const [x, y] = [e / this.#scale + left + content.width / 2, f / this.#scale + top + content.height / 2]
      // What lies off the slide is not part of it.
      if (x + content.width / 2 > 0 && y + content.height / 2 > 0 && x - content.width / 2 < this.#wide && y - content.height / 2 < this.#tall) {
        this.#words.push({ content, middle: [x, y] })
      }
    }
    pen.restore()
  }

  async #graphic({ el, part }: Source, frame: Frame, isSlide: boolean) {
    const placed = this.#place(kid(el, 'xfrm'), frame)
    const data = kid(el, 'graphic', 'graphicData')
    const table = kid(data, 'tbl')
    if (table && placed) return this.#table(table, part, placed)
    const old = kid(data, 'oleObj', 'pic') ?? kid(data, 'AlternateContent', 'Fallback', 'oleObj', 'pic')
    if (old) return this.#thing(old, part, frame, isSlide)
    // A SmartArt comes with a drawing of itself.
    const drawing = kid(data, 'relIds') && (await this.#drawingOf(kid(data, 'relIds')!, part))
    if (!drawing || !placed) {
      this.missing = true
      return
    }
    this.#pen.save()
    this.#pen.translate(placed.x, placed.y)
    for (const shape of kids(kid(drawing.root, 'spTree'))) await this.#thing(shape, drawing, { x: 0, y: 0, sx: 1, sy: 1 }, isSlide)
    this.#pen.restore()
  }

  async #drawingOf(ids: Element, part: Part): Promise<Part | null> {
    const path = part.find(ids, 'dm')
    if (!path) return null
    const { root } = await this.#deck.part(path)
    const id = [...root.getElementsByTagName('*')].find((e) => e.localName === 'dataModelExt')?.getAttribute('relId')
    const drawing = id && part.byId(id)
    return drawing ? this.#deck.part(drawing) : null
  }

  async #table(table: Element, part: Part, placed: Placed) {
    const [pen, unit, says] = [this.#pen, this.#unit, kid(table, 'tblPr')]
    const columns = kids(kid(table, 'tblGrid'), 'gridCol').map((c) => (amount(c, 'w') ?? 0) * unit)
    const rows = kids(table, 'tr')
    const styles = await this.#tableStyle(kid(says, 'tableStyleId')?.textContent ?? '')
    const total = (sizes: number[], from: number, count: number) => sizes.slice(from, from + count).reduce((a, b) => a + b, 0)
    const heights = rows.map((row) => (amount(row, 'h') ?? 0) * unit)
    for (const [y, row] of rows.entries()) {
      for (const [x, cell] of kids(row, 'tc').entries()) {
        if (isOn(cell, 'hMerge') || isOn(cell, 'vMerge')) continue
        const box = {
          x: placed.x + total(columns, 0, x),
          y: placed.y + total(heights, 0, y),
          w: total(columns, x, amount(cell, 'gridSpan') ?? 1),
          h: total(heights, y, amount(cell, 'rowSpan') ?? 1),
        }
        const band = isOn(says, 'bandRow') && (y - (isOn(says, 'firstRow') ? 1 : 0)) % 2 === 0
        const parts = [
          isOn(says, 'firstRow') && y === 0 && 'firstRow',
          isOn(says, 'lastRow') && y === rows.length - 1 && 'lastRow',
          isOn(says, 'firstCol') && x === 0 && 'firstCol',
          band && 'band1H',
          'wholeTbl',
        ].flatMap((name) => (name && kid(styles, name)) || [])
        const own = kid(cell, 'tcPr')
        const fill = fillIn(own) ?? parts.map((p) => fillIn(kid(p, 'tcStyle', 'fill'))).find((f) => f)
        const palette = this.#palette
        if (fill) await fillWith(pen, { el: fill, part, palette }, whole(box), box, this.#deck, unit)
        for (const [name, side, line] of [
          ['lnL', 'left', [box.x, box.y, box.x, box.y + box.h]],
          ['lnR', 'right', [box.x + box.w, box.y, box.x + box.w, box.y + box.h]],
          ['lnT', 'top', [box.x, box.y, box.x + box.w, box.y]],
          ['lnB', 'bottom', [box.x, box.y + box.h, box.x + box.w, box.y + box.h]],
        ] as const) {
          const inner = { left: x > 0, right: x < columns.length - 1, top: y > 0, bottom: y < rows.length - 1 }[side]
          const kindOf = inner ? (side === 'left' || side === 'right' ? 'insideV' : 'insideH') : side
          const borders = parts.flatMap((p) => kid(p, 'tcStyle', 'tcBdr', kindOf, 'ln') ?? [])
          const found = [kid(own, name), ...borders].filter((l) => l !== null).map((l) => ({ el: l, part, palette }))
          if (found.length > 0) strokeWith(pen, found, new Path2D(`M${line[0]} ${line[1]}L${line[2]} ${line[3]}`), null, box, unit)
        }
        const body = kid(cell, 'txBody')
        if (!body) continue
        const color = parts.map((p) => colorIn(kid(p, 'tcTxStyle'), palette)).find((c) => c)
        await this.#text(
          { ...box, turn: 0, flipX: false, flipY: false },
          { left: 0, top: 0, width: box.w, height: box.h },
          {
            body,
            frames: [cellFrame(own)],
            styles: [kid(body, 'lstStyle')].filter((s) => s !== null),
            usual: this.#usualStyles(null, []),
            fonts: kid(this.#theme, 'fontScheme'),
            palette,
            color,
            bold: parts.some((p) => isOn(kid(p, 'tcTxStyle'), 'b')),
          },
        )
      }
    }
  }

  /** The look of a table, by its number. The usual one is often not in the file. */
  async #tableStyle(id: string): Promise<Element | null> {
    const path = this.#main.byKind('tableStyles')
    const list = path && kids((await this.#deck.part(path).catch(() => null))?.root)
    const found = list && list.find((s) => s.getAttribute('styleId') === id)
    if (found || id !== USUAL_TABLE) return found || null
    const color = (name: string, tint = '') => `<solidFill><schemeClr val="${name}">${tint}</schemeClr></solidFill>`
    const line = (name: string) => `<${name}><ln w="12700">${color('lt1')}</ln></${name}>`
    const lines = ['left', 'right', 'top', 'bottom', 'insideH', 'insideV'].map(line).join('')
    const text = (name: string, bold = '') => `<tcTxStyle${bold}><schemeClr val="${name}"/></tcTxStyle>`
    const strong = (name: string) => `<${name}>${text('lt1', ' b="on"')}<tcStyle><fill>${color('accent1')}</fill></tcStyle></${name}>`
    const usual = `<s>
      <wholeTbl>${text('dk1')}<tcStyle><tcBdr>${lines}</tcBdr><fill>${color('accent1', '<tint val="20000"/>')}</fill></tcStyle></wholeTbl>
      <band1H><tcStyle><fill>${color('accent1', '<tint val="40000"/>')}</fill></tcStyle></band1H>
      ${['firstRow', 'lastRow', 'firstCol'].map(strong).join('')}
    </s>`
    return new DOMParser().parseFromString(usual, 'application/xml').documentElement
  }
}

function exampleFor(holder: Element, chain: Source[]): string | undefined {
  const type = [holder, ...chain.map((s) => holderOf(s.el))].map((ph) => ph?.getAttribute('type')).find((t) => t)
  if (!type || type === 'body' || type === 'subTitle' || type === 'obj') return 'Your words'
  return /title/i.test(type) ? 'Your title' : undefined
}

function withWords(body: Element, words: string): Element {
  const copy = body.cloneNode(true) as Element
  const name = (local: string) => document.createElementNS('', local)
  const [run, text] = [name('r'), name('t')]
  text.textContent = words
  run.append(text)
  ;(kid(copy, 'p') ?? copy.appendChild(name('p'))).append(run)
  return copy
}

/** A cell says the same as a shape, in other words. */
function cellFrame(says: Element | null): Element {
  const frame = document.createElementNS('', 'bodyPr')
  for (const [from, to] of [['marL', 'lIns'], ['marR', 'rIns'], ['marT', 'tIns'], ['marB', 'bIns'], ['anchor', 'anchor'], ['vert', 'vert']]) {
    const value = says?.getAttribute(from)
    if (value) frame.setAttribute(to, value)
  }
  return frame
}

function whole({ x, y, w, h }: Box): Path2D {
  const path = new Path2D()
  path.rect(x, y, w, h)
  return path
}

/** Some shapes have a side in the shade, such as a can. */
function shade(pen: CanvasRenderingContext2D, how: string, path: Path2D) {
  const strength = { lighten: 0.4, lightenLess: 0.2, darken: 0.4, darkenLess: 0.2 }[how]
  if (!strength) return
  const color: Rgb = how.startsWith('light') ? { r: 1, g: 1, b: 1, a: 1 } : { r: 0, g: 0, b: 0, a: 1 }
  pen.fillStyle = cssOf(change(color, ['alpha', strength]))
  pen.fill(path, 'evenodd')
}

/** Its outline: one that PowerPoint knows by name, or one that somebody drew. */
function shapeOf(looks: Element[]): { shape: Shape; pulled: string } {
  const known = shapes as Record<string, Shape>
  for (const el of looks) {
    const name = kid(el, 'prstGeom')
    if (name) {
      return { shape: known[name.getAttribute('prst') ?? ''] ?? known.rect, pulled: sums(kid(name, 'avLst')) }
    }
    const drawn = kid(el, 'custGeom')
    if (drawn) return { shape: drawnShape(drawn), pulled: '' }
  }
  return { shape: known.rect, pulled: '' }
}

const sums = (list: Element | null) =>
  kids(list, 'gd').map((gd) => `${gd.getAttribute('name')} ${gd.getAttribute('fmla')?.trim().replace(/\s+/g, ' ')}`).join(';')

function drawnShape(el: Element): Shape {
  const points = (step: Element) => kids(step, 'pt').map((p) => `${p.getAttribute('x')} ${p.getAttribute('y')}`).join(' ')
  const steps: Record<string, (step: Element) => string> = {
    moveTo: (s) => `M ${points(s)}`,
    lnTo: (s) => `L ${points(s)}`,
    cubicBezTo: (s) => `C ${points(s)}`,
    quadBezTo: (s) => `Q ${points(s)}`,
    arcTo: (s) => `A ${['wR', 'hR', 'stAng', 'swAng'].map((name) => s.getAttribute(name)).join(' ')}`,
    close: () => 'Z',
  }
  const room = kid(el, 'rect')
  return {
    av: sums(kid(el, 'avLst')),
    gd: sums(kid(el, 'gdLst')),
    paths: kids(kid(el, 'pathLst'), 'path').map((path): Shape['paths'][number] => ({
      d: kids(path).flatMap((step) => steps[step.localName]?.(step) ?? []).join(';'),
      w: amount(path, 'w'),
      h: amount(path, 'h'),
      fill: path.getAttribute('fill') ?? undefined,
      stroke: !isOff(path, 'stroke'),
    })),
    ...(room && { room: ['l', 't', 'r', 'b'].map((side) => room.getAttribute(side) ?? side) }),
  }
}
