import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { arrivesAs, markSample } from '../motion/arrivals'
import { routeText } from '../motion/routes'
import { SlideArt } from '../page/SlideArt'
import { SlideGround } from '../page/SlideGround'
import { brandOf, markPicture, type Brand } from '../studio/brand'
import { paletteOf, startsCovered } from '../studio/designs'
import { chipOf, partsOf } from '../studio/folds'
import { cssNameOf, fontsOf, fontsReady, fontStyle, sizeOfWords, type WordStyle } from '../studio/fonts'
import { ForFiles } from '../studio/forFiles'
import { isWeb, linkName } from '../studio/links'
import { sizeOfText } from '../studio/measure'
import { ownFamilies } from '../studio/ownFonts'
import { phoneSlide } from '../studio/phone'
import { pictureFile } from '../studio/pictures'
import { readyOf } from '../studio/readyShapes'
import { Ripple } from '../studio/Ripple'
import { colorBefore, liesOver, menuOf, picturesIn, webPages, type Site, type Slide } from '../studio/site'
import { movesOf, specOf } from '../studio/solidSpec'
import type { Spec } from '../studio/solidStage'
import { ThingLook } from '../studio/ThingLook'
import { kindOf, placeOf, turnOf, type Content, type Thing } from '../studio/things'
import { answerOf, answers, feelOf, type Moment } from '../studio/touch'
import { zip, type Entry } from '../studio/zip'
import { fontsFor, HANKEN, licensesFor, sayFamily, type Used } from './letters'
import { namer, num, roundAll, slug } from './names'
import { media, printNode, rule } from './print'
import { sampleStyles } from './sampleStyles'
import { scriptOf, type Part } from './script'
import { BASE, BLOCKS, PHONE_BASE, type Block } from './styles'

const SVG = 'http://www.w3.org/2000/svg'
const NOTE = 'Made with Doodle2Code, https://www.doodle2code.app'
const PATIENCE = 4000 // ms to wait for fonts; without internet they may never come

export type TextFile = { name: string; text: string }
export type Code = {
  files: TextFile[] // what you can read and copy
  missing: number // pictures that are not on this device
  pack: () => Promise<Blob> // everything in one ZIP
}

type Solid = { wide: { across: number; spec: Spec } }
type Text = Extract<Content, { type: 'text' }>
/** One thing on a slide: on a computer and, if it was rearranged, on a phone. */
type Pair = { wide: Thing; small?: Thing }

/** Writes your website as files that work on their own, and that you can read and change. */
export async function writeCode(site: Site, title: string): Promise<Code> {
  return (await writerOf(site, title)).write()
}

async function writerOf(site: Site, title: string): Promise<Writer> {
  const { text, words } = brandOf(site, title)
  await Promise.race([fontsReady([...fontsOf(site.things), { ...words, text }]), new Promise((done) => setTimeout(done, PATIENCE))])
  const { logo } = site
  const names = [...picturesIn({ ...site, logo: logo && { ...logo, drawn: undefined } })] // the finished logo is enough
  const blobs = await Promise.all(names.map((name) => pictureFile(name).catch(() => null)))
  const writer = new Writer(site, title)
  names.forEach((name, i) => writer.addPicture(name, blobs[i]))
  return writer
}

/** The first slide as it is on a computer, with its fonts and pictures inside. Nothing has to be loaded anymore. */
export type Still = { main: Element; css: string; fonts: string; solids: Record<string, Solid>; top: number; height: number; about: string | undefined }

const SEEN = 537.6 // how much of a slide is on the picture, from top to bottom
const EDGE = 48

export async function writeFirstSlide(site: Site): Promise<Still> {
  const [first] = site.slides
  const things = site.things.filter((thing) => thing.slide === first.id)
  const writer = await writerOf({ ...site, still: true, slides: [{ ...first, asDrawn: true }], things }, '')
  return writer.writeStill()
}

class Writer {
  readonly #site: Site
  readonly #title: string
  readonly #page = document.implementation.createHTMLDocument()
  readonly #ownFonts = new Map(ownFamilies().map((family) => [cssNameOf(family), family]))
  readonly #class = namer(['added', 'draws', 'fill', 'line', 'logo', 'pages', 'photo', 'sketch', 'words'])
  readonly #image = namer()
  readonly #ids = new Map<string, string>() // slides
  readonly #files = new Map<string, string>() // and the page each is on
  readonly #pictures = new Map<string, string>()
  readonly #assets: { name: string; get: () => Promise<Uint8Array<ArrayBuffer>> }[] = []
  readonly #blocks = new Set<Block>()
  readonly #parts = new Set<Part>()
  readonly #used: Used[] = []
  readonly #solids: Record<string, unknown> = {}
  readonly #css = { wide: [] as string[], over: [] as string[], press: [] as string[], phone: [] as string[] }
  readonly #host = document.createElement('div')
  readonly #root: Root = createRoot(this.#host)
  readonly #brand: Brand
  #logo: string | undefined // the file it is in
  #sample = false
  #missing = 0

  constructor(site: Site, title: string) {
    this.#site = site
    this.#title = title
    this.#brand = brandOf(site, title)
    const id = namer(['main'])
    const file = namer(['index'])
    for (const [i, slides] of webPages(site.slides).entries()) {
      const page = i === 0 ? 'index' : file(slug(slides[0].name) || 'page')
      for (const slide of slides) {
        const name = slug(slide.name)
        this.#ids.set(slide.id, id(/^[a-z]/.test(name) ? name : `slide-${name || 'untitled'}`))
        this.#files.set(slide.id, `${page}.html`)
      }
    }
  }

  addPicture(name: string, blob: Blob | null) {
    if (!blob) {
      this.#missing += 1
      return
    }
    const kind = { 'image/jpeg': 'jpg', 'image/svg+xml': 'svg' }[blob.type] ?? (/^image\/(\w+)$/.exec(blob.type)?.[1] || 'png')
    const file = `images/${this.#image(name === this.#site.logo?.file ? 'logo' : 'picture')}.${kind}`
    this.#pictures.set(name, file)
    if (name === this.#site.logo?.file) this.#logo = file
    this.#assets.push({ name: file, get: async () => new Uint8Array(await blob.arrayBuffer()) })
  }

  async write(): Promise<Code> {
    const pages = webPages(this.#site.slides)
    const bodies = pages.map((slides) => this.#body(slides))
    flushSync(() => this.#root.unmount())
    this.#blocks.add('logo')
    if (!this.#logo) {
      const file = `images/${this.#image('logo')}.svg`
      this.#assets.push({ name: file, get: () => Promise.resolve(new TextEncoder().encode(markPicture(this.#brand.mark))) })
      this.#logo = file
    }
    this.#css.wide.push(this.#logoStyle())
    if (menuOf(this.#site).length > 0) this.#blocks.add('nav')
    this.#use({ family: HANKEN, weight: 400, italic: false, text: '' })
    if (this.#blocks.has('nav')) this.#use({ family: HANKEN, weight: 600, italic: false, text: menuOf(this.#site).map((slide) => slide.name).join('') })

    const fonts = await fontsFor(this.#used)
    const script = scriptOf(this.#parts)
    const hasSolids = Object.keys(this.#solids).length > 0
    const files: TextFile[] = [
      ...pages.map((slides, i) => ({ name: this.#files.get(slides[0].id)!, text: this.#html(slides, bodies[i], script !== '', hasSolids) })),
      { name: 'styles.css', text: this.#styles(fonts.css) },
      ...(script ? [{ name: 'script.js', text: `// ${NOTE}\n\n${script}` }] : []),
    ]
    const encode = (name: string, text: string): Entry => ({ name, bytes: new TextEncoder().encode(text) })
    return {
      files,
      missing: this.#missing,
      pack: async () => {
        const [assets, licenses, engine] = await Promise.all([
          Promise.all([...this.#assets, ...fonts.files].map(async ({ name, get }) => ({ name, bytes: await get() }))),
          licensesFor(fonts.families, hasSolids),
          hasSolids ? fetchEngine() : null,
        ])
        const solids = engine
          ? [{ name: '3d/engine.js', bytes: engine }, encode('3d/shapes.js', `// The 3D shapes, by their class in the HTML.\nwindow.shapes = ${toShort(this.#solids)}\n`)]
          : []
        return zip([...files.map(({ name, text }) => encode(name, text)), ...solids, ...assets, encode('README.txt', readme(this.#title, files)), ...licenses])
      },
    }
  }

  async writeStill(): Promise<Still> {
    const [slide] = this.#site.slides
    const main = this.#make('main', {}, ...this.#body([slide]))
    flushSync(() => this.#root.unmount())
    const fonts = await fontsFor(this.#used)
    const inside = new Map(
      await Promise.all([...this.#assets, ...fonts.files].map(async ({ name, get }) => [name, await asAddress(name, await get())] as const)),
    )
    const bring = (css: string) => css.replace(/url\('([^']+)'\)/g, (as, name) => (inside.has(name) ? `url('${inside.get(name)}')` : as))
    for (const image of main.querySelectorAll('img')) image.setAttribute('src', inside.get(image.getAttribute('src') ?? '') ?? '')
    return {
      main,
      css: bring(this.#styles('', false)),
      fonts: bring(fonts.css),
      solids: this.#solids as Record<string, Solid>,
      top: this.#topOf(slide),
      height: slide.height,
      about: aboutOf([main]),
    }
  }

  /** Where the picture starts. It is less high than a slide, and the heading has to be on it. */
  #topOf(slide: Slide): number {
    const heading = slide.ground === 'empty' && this.#biggest(slide.id)
    if (!heading) return 0
    const { top, height } = placeOf(heading)
    if (top + height + EDGE <= SEEN) return 0
    return Math.max(0, Math.min(slide.height - SEEN, top - EDGE))
  }

  // --- Pages ---

  #html(slides: Slide[], body: Node[], script: boolean, solids: boolean): string {
    const first = slides[0]
    const isHome = this.#files.get(first.id) === 'index.html'
    const title = isHome ? this.#title : `${first.name || 'Untitled'} | ${this.#title}`
    const about = aboutOf(body)
    const head = [
      this.#make('meta', { charset: 'utf-8' }),
      this.#make('meta', { name: 'viewport', content: 'width=device-width, initial-scale=1' }),
      this.#make('title', {}, title),
      ...(about ? [this.#make('meta', { name: 'description', content: about })] : []),
      this.#make('link', { rel: 'icon', href: this.#logo! }),
      this.#make('link', { rel: 'stylesheet', href: 'styles.css' }),
      ...(solids ? ['3d/shapes.js', '3d/engine.js'] : []).map((src) => this.#make('script', { src, defer: '' })),
      ...(script ? [this.#make('script', { src: 'script.js', defer: '' })] : []),
    ]
    const main = this.#make('main', {}, ...body)
    const top = [this.#corner(), ...(this.#blocks.has('nav') ? [this.#nav(first)] : [])]
    // Without this, an iPhone does not show that you press something.
    const presses = this.#blocks.has('press') ? ' ontouchstart' : ''
    const print = (nodes: Node[]) => nodes.map((node) => printNode(node, 1)).join('')
    return `<!doctype html>\n<!-- ${NOTE} -->\n<html lang="en">\n<head>\n${print(head)}</head>\n<body${presses}>\n${print([...top, main])}</body>\n</html>\n`
  }

  /** The logo and the name beside it, that go to the first page. */
  #corner(): Element {
    const { text } = this.#brand
    const picture = this.#make('img', { src: this.#logo!, alt: '' })
    return this.#make('a', { class: 'logo', href: 'index.html', 'aria-label': `${this.#title}, first page` }, picture, ...(text ? [this.#make('span', {}, text)] : []))
  }

  #logoStyle(): string {
    const { logo, text, words, color, dark } = this.#brand
    const wide = logo ? Math.min(140, Math.round((30 * logo.width) / logo.height)) : 26
    const room = Math.max(44, wide + 24 + (text ? 9 + Math.min(220, sizeOfText({ ...words, text }).width + 2) : 0))
    const letters = text ? [`color: ${color}`, `font-size: ${words.size}px`, ...this.#fontLines({ ...words, text }).filter((line) => !line.startsWith('line-height'))] : []
    return [
      `/* How wide your logo is. The buttons beside it start from there. */\n${rule('body', [`--logo-room: ${room}px`])}`,
      rule('.logo img', [`width: ${wide}px`]),
      ...(text ? [rule('.logo span', letters)] : []),
      ...(dark ? [rule('.logo', ['background: #14161cd9'])] : []),
    ].join('\n')
  }

  #nav(current: Slide): Element {
    const isOnePage = webPages(this.#site.slides).length === 1
    const links = menuOf(this.#site).map((slide) =>
      this.#make(
        'a',
        { href: isOnePage ? `#${this.#spot(slide.id)}` : this.#files.get(slide.id)!, ...(!isOnePage && slide === current && { 'aria-current': 'page' }) },
        slide.name || 'Untitled',
      ),
    )
    return this.#make('nav', { class: 'pages', 'aria-label': isOnePage ? 'On this page' : 'Web pages' }, ...links)
  }

  /** Where a link to a slide goes. One that stays is always on the screen already, so then it is a spot just before it. */
  #spot(slide: string): string {
    const name = this.#ids.get(slide)!
    return this.#staying(slide) ? `${name}-start` : name
  }

  #staying(id: string): boolean {
    return !this.#site.still && Boolean(this.#site.slides.find((slide) => slide.id === id)?.stays)
  }

  #body(slides: Slide[]): Node[] {
    const small = slides.map((slide, i) => phoneSlide(slide, this.#site.things, sizeOfText, i === 0))
    const main = this.#mainHeading(slides)
    const made = slides.map((slide, i): Node[] => {
      const { id, ground, height, design, backdrop } = slide
      const name = this.#ids.get(id)!
      const isSample = ground !== 'empty'
      const phone = small[i]
      const pairs = this.#site.things
        .filter((thing) => thing.slide === id)
        .map((wide): Pair => ({ wide, small: phone?.things.find((t) => t.id === wide.id) }))

      const back = [design ? paletteOf(design).paper : '#fff']
      const phoneBack: string[] = []
      const art: Element[] = []
      if (backdrop && this.#pictures.has(backdrop)) back.push(`url('${this.#pictures.get(backdrop)}') 0 0 / 100% auto no-repeat`)
      else if (!isSample && design && design.art !== 'plain' && !this.#site.still) {
        art.push(this.#livingArt(name, <SlideArt design={design} height={height} before={colorBefore(slides, slide)} />, startsCovered(design.art)))
        if (phone) {
          this.#blocks.add('onlyWide')
          art[0].classList.add('on-wide')
          art.push(this.#livingArt(`${name}-phone`, <SlideArt design={design} height={phone.height} phone before={colorBefore(slides, slide)} />, startsCovered(design.art)))
          art[1].classList.add('on-phone')
        }
      } else if (!isSample && design && design.art !== 'plain') {
        back.push(`url('${this.#art(name, <SlideArt design={design} height={height} />)}') 0 0 / 100% auto no-repeat`)
        if (phone) phoneBack.push(`background-image: url('${this.#art(`${name}-phone`, <SlideArt design={design} height={phone.height} phone />)}')`)
      }
      this.#css.wide.push(`/* ${slide.name.replace(/\*\//g, '') || 'Untitled'} */\n`)
      this.#css.wide.push(rule(`#${name}`, [`--height: ${num(height)}`, ...(isSample ? [] : [`background: ${back.join(' ')}`])]))
      this.#css.phone.push(
        rule(`#${name}`, phone ? [...(isSample ? ['--height: 0'] : [`--height: ${num(phone.height)}`, ...phoneBack])] : ['--px: calc(100cqw / 1024)']),
      )
      const things = pairs.map((pair) => this.#thing(pair, isSample ? 'div' : pair.wide.id === main ? 'h1' : null, i))
      const stays = this.#staying(id)
      if (stays) this.#blocks.add('stays')
      const over = !this.#site.still && liesOver(slides[i - 1], slide, this.#site.things)
      if (over) this.#blocks.add('over')
      const label = { id: name, class: ['slide', ...(stays ? ['stays'] : []), ...(over ? ['over'] : [])].join(' '), 'aria-label': slide.name || 'Untitled' }
      const note = this.#page.createComment(slide.name.replace(/-+/g, '-') || 'Untitled')
      const spot = stays ? [this.#make('span', { id: this.#spot(id) })] : []
      if (!isSample) return [note, ...spot, this.#make('section', label, ...art, ...things)]
      return [note, ...spot, this.#make('div', { ...label, role: 'group' }, this.#ground(slide, things, phone && phone.things.length > 0 ? phone.height : null, phone !== null))]
    })
    // What stays is let go at the end of the element around it, when the last slide of the stack is there.
    const nodes: Node[] = []
    for (let i = 0; i < slides.length; i++) {
      let last = i
      while (last < slides.length - 1 && this.#staying(slides[last].id)) last++
      const { design, id } = slides[i]
      // Cards that slide over each other have no ground of their own, so it is behind all of them.
      if (last > i && design) this.#css.wide.push(rule(`.stack:has(> #${this.#ids.get(id)!})`, [`background: ${paletteOf(design).paper}`]))
      nodes.push(...(last > i ? [this.#make('div', { class: 'stack' }, ...made.slice(i, last + 1).flat())] : made[i]))
      i = last
    }
    return nodes
  }

  /** The biggest heading at the start says what the page is about. */
  #mainHeading(slides: Slide[]): number | undefined {
    if (slides.some((slide) => slide.ground === 'top')) return undefined
    return slides.map((slide) => this.#biggest(slide.id)).find((heading) => heading)?.id
  }

  #biggest(slide: string): Thing | undefined {
    return this.#site.things.filter((t) => t.slide === slide && headingSize(t) > 0).sort((a, b) => headingSize(b) - headingSize(a))[0]
  }

  // --- The backgrounds ---

  /** Draws a part of the app without showing it, and gives what came out. */
  #draw(part: ReactNode): Element[] {
    const place = (name: string) => this.#pictures.get(name) ?? ''
    flushSync(() => this.#root.render(<ForFiles value={place}>{part}</ForFiles>))
    const copy = this.#page.importNode(this.#host, true)
    return [...copy.children]
  }

  #art(name: string, art: ReactNode): string {
    const [svg] = this.#draw(art)
    return this.#picture(`${name}-background`, svg)
  }

  /** The shapes of a template in the page itself, where script.js can reach them. */
  #livingArt(name: string, art: ReactNode, isThere: boolean): Element {
    const [svg] = this.#draw(art)
    clean(svg, `${name}-background`)
    svg.setAttribute('class', 'art')
    this.#blocks.add('art')
    this.#blocks.add('arrive')
    this.#parts.add('arrive')
    if (!isThere) this.#arrives(svg, 'mosaic')
    return svg
  }

  #arrives(element: Element, way: string) {
    element.setAttribute('data-arrives', way)
    this.#blocks.add('arrive')
    this.#parts.add('arrive')
  }

  /** Keeps a drawing as a file of its own. */
  #picture(name: string, svg: Element): string {
    const file = `images/${this.#image(name)}.svg`
    clean(svg, name)
    svg.removeAttribute('class')
    svg.removeAttribute('aria-hidden')
    const text = printNode(svg).replace('<svg', `<svg xmlns="${SVG}"`)
    this.#assets.push({ name: file, get: () => Promise.resolve(new TextEncoder().encode(text)) })
    return file
  }

  /** A part of the sample website, with your own words, pictures and links. */
  #ground(slide: Slide, things: Element[], height: number | null, stacks: boolean): Element {
    this.#sample = true
    const spot = <div className="added" />
    const [ground] = this.#draw(
      <SlideGround ground={slide.ground} height={slide.height} links={slide.links} words={slide.words} pictures={slide.pictures} widths={slide.widths} added={spot} onGo={() => {}} />,
    )
    ground.removeAttribute('style')
    if (stacks) ground.classList.add('stacks')
    const added = ground.querySelector('.added')!
    if (things.length > 0) added.append(...things)
    else added.remove()
    if (height !== null) added.setAttribute('style', `--height: ${num(height)}`)
    for (const svg of ground.querySelectorAll('svg')) {
      if (added.contains(svg)) continue
      const name = svg.closest('[data-name]')?.getAttribute('data-name') ?? 'picture'
      const isLow = svg.getAttribute('preserveAspectRatio')?.includes('YMax') // the top is what may be cut off
      svg.replaceWith(this.#make('img', { src: this.#picture(slug(name), svg), alt: '', class: isLow ? 'sketch low' : 'sketch' }))
    }
    for (const part of [ground, ...ground.querySelectorAll('*')]) {
      if (added.contains(part)) continue
      for (const { name } of [...part.attributes]) if (name.startsWith('data-') || name === 'draggable') part.removeAttribute(name)
      if (part.localName === 'a') this.#link(part, part.getAttribute('href')!.replace(/^#/, ''))
      if (part.childNodes.length === 1 && part.firstChild!.nodeType === 3) this.#breakLines(part, part.textContent!)
    }
    if (!this.#site.still) {
      markSample(ground)
      this.#blocks.add('arrive')
      this.#parts.add('arrive')
    }
    const text = ground.textContent!
    for (const weight of [400, 600]) this.#use({ family: HANKEN, weight, italic: false, text })
    this.#use({ family: 'Host Grotesk Variable', weight: 600, italic: false, text })
    return ground
  }

  // --- What you made ---

  #thing({ wide, small }: Pair, tag: string | null, slide: number): Element {
    const { content, solid, motion } = wide
    const kind = kindOf(wide)
    const presses = answers(wide)
    const isText = content?.type === 'text'
    const name = this.#class(this.#nameOf(wide))
    const turnsItself = solid !== undefined && (motion === 'turn' || motion === 'tilt')
    const moves = motion !== 'none' && !turnsItself

    let inside: Node[]
    const folds = isText ? content.folds : undefined
    if (folds) inside = this.#folds(content as Text, small?.content as Text | undefined, name)
    else if (isText) inside = this.#words(content, small?.content as Text | undefined)
    else if (content) inside = [this.#photo(content as Extract<Content, { type: 'picture' }>, slide)]
    else inside = this.#drawing(wide, small, name)

    const classes = ['thing', name]
    if (isText) classes.splice(1, 0, content.font === 'heading' ? 'heading' : 'text')
    if (kind === 'box') classes.push('behind')
    if (kind === 'box') this.#blocks.add('behind')
    if (isText) this.#blocks.add('text')

    const feel = feelOf(wide)
    if (presses) {
      this.#blocks.add('press')
      classes.push('press')
      if (feel === 'shrink' || feel === 'lift') classes.push(feel)
      if (feel === 'ripple' && !content) inside.push(...this.#ripple(wide, small, name))
    }
    if (moves) {
      this.#blocks.add('motion')
      this.#blocks.add(motion)
      if (motion === 'tilt') this.#parts.add('tilt')
      else if (motion !== 'float') this.#parts.add('replay')
      const ripples = inside.filter((node) => node instanceof Element && node.classList.contains('ripple'))
      const rest = inside.filter((node) => !ripples.includes(node))
      inside = [this.#make('span', { class: `motion ${motion}` }, ...rest), ...ripples]
    }

    this.#place(name, wide, small, presses)
    const link = folds ? null : wide.goesTo
    const label = link && !isText && kind !== 'button' && content?.type !== 'picture' ? (linkName(this.#site, link) ?? 'Link') : null
    let element: Element
    if (folds) {
      element = this.#make('div', { class: [...classes, 'folds'].join(' ') }, ...inside)
    } else if (isText) {
      element = this.#make(tag ?? (content.font !== 'heading' ? 'p' : headingSize(wide) < 0.7 * headingSize(this.#biggest(wide.slide)!) ? 'h3' : 'h2'), { class: classes.join(' ') })
      const holder = link ? this.#make('a', {}) : element
      if (link) this.#link(holder, link)
      if (link) element.append(holder)
      holder.append(...inside)
    } else if (link) {
      element = this.#make('a', { class: classes.join(' '), ...(label && { 'aria-label': label }) }, ...inside)
      this.#link(element, link)
    } else if (kind === 'button') {
      element = this.#make('button', { type: 'button', class: classes.join(' ') }, ...inside)
    } else if (inside.length === 1 && !moves && !solid) {
      element = inside[0] as Element // needs nothing around it
      element.setAttribute('class', classes.join(' '))
    } else {
      element = this.#make('div', { class: classes.join(' ') }, ...inside)
    }
    const way = arrivesAs(wide, this.#site)
    if (way) this.#arrives(element, way)
    if (wide.route) {
      element.setAttribute('data-route', routeText(wide.route))
      if (small?.route) element.setAttribute('data-route-phone', routeText(small.route))
      this.#parts.add('route')
    }
    return element
  }

  #nameOf(thing: Thing): string {
    const { content, solid, words } = thing
    if (content?.type === 'picture') return 'picture'
    if (content) return `${content.font === 'heading' ? 'heading' : 'text'}-${slug(content.text, 3) || 'words'}`
    const kind = kindOf(thing)
    if (kind === 'button') return `button-${slug(words, 3) || 'plain'}`
    if (solid) return `solid-${solid.shape === 'own' ? 'drawing' : solid.shape}`
    if (kind === 'box') return 'box'
    return readyOf(thing) ?? 'drawing'
  }

  /** Where it is, how big it is and what color it has, at every moment and on both screens. */
  #place(name: string, wide: Thing, small: Thing | undefined, presses: boolean) {
    const looks = [wide, ...(small ? [small] : [])].map((thing) => this.#look(thing))
    this.#css.wide.push(rule(`.${name}`, [...looks[0].place, ...looks[0].rest, ...this.#colors(wide, 'rest')]))
    if (looks[1]) {
      const other = (key: 'place' | 'rest') => looks[1][key].filter((line) => !looks[0][key].includes(line))
      const place = other('place')
      if (wide.turn && !small!.turn) place.push('rotate: none')
      this.#css.phone.push(rule(`.${name}`, [...place, ...other('rest')]))
    }
    if (!presses) return
    // Only what is different from when nobody touches it.
    const changed = (moment: Moment) => this.#colors(wide, moment).filter((line) => !this.#colors(wide, 'rest').includes(line))
    this.#css.over.push(rule(`.${name}:hover`, changed('over')))
    this.#css.press.push(rule(`.${name}:active`, changed('press')))
  }

  #look(thing: Thing): { place: string[]; rest: string[] } {
    const { content, solid } = thing
    const turned = [`rotate: ${turnOf(thing) ?? 'none'}`].filter((line) => line !== 'rotate: none')
    let { left, top, width, height } = placeOf(thing)
    if (content?.type !== 'text') {
      const words = !content && kindOf(thing) === 'button' && !solid?.wrap ? this.#wordsOn(thing) : null
      return { place: [`--x: ${num(left)}; --y: ${num(top)}; --w: ${num(width)}; --h: ${num(height)}`], rest: [...turned, ...(words ?? [])] }
    }
    // Letters are never exactly as wide on every device. A little room keeps the lines as they are.
    // Longer texts have lines that end where there is no more room, so there it would move words up.
    const style = fontStyle(content)
    const lines = content.height / (sizeOfWords(content) * Number(style.lineHeight ?? (content.font === 'heading' ? 1.08 : 1.5)))
    const spare = lines < content.text.split('\n').length + 0.5 ? Math.max(2, width * 0.008) : 0
    left -= { left: 0, center: spare / 2, right: spare }[content.align ?? 'left']
    width += spare
    const size = sizeOfWords(content) * thing.scale
    return { place: [`--x: ${num(left)}; --y: ${num(top)}; --w: ${num(width)}; --size: ${num(size)}`], rest: [...turned, ...this.#fontLines(content)] }
  }

  /** How these words differ from other headings or texts. */
  #fontLines(words: WordStyle & { text?: string }): string[] {
    const style = fontStyle(words)
    const usual = fontStyle({ font: words.font })
    this.#use({ family: firstFamily(style.fontFamily!), weight: Number(style.fontWeight), italic: style.fontStyle === 'italic', text: words.text ?? '' })
    return [
      ...(style.fontFamily === usual.fontFamily ? [] : [`font-family: ${sayFamily(style.fontFamily!, this.#ownFonts)}`]),
      ...(style.fontWeight === 400 ? [] : [`font-weight: ${style.fontWeight}`]),
      ...(style.fontStyle ? [`font-style: ${style.fontStyle}`] : []),
      ...(style.lineHeight ? [`line-height: ${num(Number(style.lineHeight))}`] : []),
      ...(style.textAlign ? [`text-align: ${style.textAlign}`] : []),
      ...(style.textDecorationLine ? [`text-decoration-line: ${style.textDecorationLine}`] : []),
    ]
  }

  #colors(thing: Thing, moment: Moment): string[] {
    const { content, solid } = thing
    if (!answers(thing)) {
      if (content?.type === 'text') return [`--words: ${content.color}`]
      return solid ? [`--face: ${specOf(thing, 'no', 1).color}`] : []
    }
    const { face, ink, words } = answerOf(thing)
    const own = thing.look === 'neon' && !solid && words ? this.#neonWords(thing) : null // its letters keep glowing
    return [
      ...(face ? [`--face: ${face[moment]}`] : solid ? [`--face: ${specOf(thing, 'no', 1).color}`] : []),
      ...(ink ? [`--ink: ${ink[moment]}`] : []),
      ...(words && (content || kindOf(thing) === 'button') ? [`--words: ${own ?? words[moment]}`] : []),
    ]
  }

  #neonWords(thing: Thing): string | null {
    return this.#wordsSpan(thing)?.style.color ?? null
  }

  #wordsSpan(thing: Thing): HTMLElement | null {
    const holder = this.#make('div', {}, ...this.#draw(<ThingLook thing={thing} answer={answerOf(thing)} plays="always" />))
    return holder.querySelector<HTMLElement>('.words')
  }

  /** The size of the words on a button, and where they are if that is not in the middle. */
  #wordsOn(thing: Thing): string[] | null {
    const span = this.#wordsSpan(thing)
    if (!span) return null
    const { width, height } = placeOf(thing)
    const spot = (at: string, size: number) => (parseFloat(at) / size) * 100
    const [left, top] = [spot(span.style.left, width), spot(span.style.top, height)]
    return [
      `--size: ${num(parseFloat(span.style.fontSize))}`,
      ...(Math.abs(left - 50) > 0.5 ? [`--left: ${num(left)}%`] : []),
      ...(Math.abs(top - 50) > 0.5 ? [`--top: ${num(top)}%`] : []),
      ...(span.style.textShadow ? [`--shine: ${span.style.textShadow}`] : []),
    ]
  }

  /** Words with their line breaks. Breaks made for a wide slide do not count on a phone. */
  #words(wide: Text, small: Text | undefined): Node[] {
    const holder = this.#make('p', {})
    this.#breakLines(holder, wide.text, small && small.text !== wide.text)
    return [...holder.childNodes]
  }

  #folds({ text, folds }: Text, small: Text | undefined, name: string): Node[] {
    this.#blocks.add('folds')
    this.#use({ family: HANKEN, weight: 600, italic: false, text })
    return partsOf(text).map(({ question, answer }, i) => {
      const chip = chipOf(folds!, i)
      const words = this.#make('p', {})
      this.#breakLines(words, answer, small !== undefined)
      const number = chip ? [this.#make('i', { style: `background: ${chip}` }, `${i + 1}`)] : []
      return this.#make('details', { name: `${name}-list`, ...(i === 0 && { open: '' }) }, this.#make('summary', {}, ...number, this.#make('span', {}, question)), words)
    })
  }

  #breakLines(holder: Element, text: string, joinsOnPhone = false) {
    const lines = text.replace(/ {2}/g, '\u00a0 ').split('\n')
    if (joinsOnPhone) this.#blocks.add('onlyWide')
    holder.replaceChildren(
      ...lines.flatMap((line, i): Node[] => {
        const words = line ? [this.#page.createTextNode(line)] : []
        if (i === 0) return words
        const joins = joinsOnPhone && line.trim() !== '' && lines[i - 1].trim() !== ''
        if (!joins) return [this.#make('br', {}), ...words]
        return [this.#make('br', { class: 'on-wide' }), this.#page.createTextNode(` ${line}`)]
      }),
    )
  }

  #photo({ file, about, behind }: Extract<Content, { type: 'picture' }>, slide: number): Element {
    this.#blocks.add('photo')
    const src = this.#pictures.get(file)
    return this.#make('img', { ...(src && { src }), alt: behind ? '' : about, ...(slide > 0 && { loading: 'lazy' }) })
  }

  /** The ink and the words of a drawing. On a phone a card can have another shape, so then both are there. */
  #drawing(wide: Thing, small: Thing | undefined, name: string): Node[] {
    this.#blocks.add('drawing')
    if (wide.solid) return this.#solid(wide, small, name)
    const answer = answers(wide) ? answerOf(wide) : undefined
    const parts = (thing: Thing, id: string) => {
      const drawn = this.#draw(<ThingLook thing={thing} answer={answer} drawsItself={thing.motion === 'draw' || arrivesAs(thing, this.#site) === 'draw'} />)
      const words = drawn.find((part) => part.classList.contains('words'))
      const shapes = drawn.filter((part) => part !== words)
      for (const part of shapes) {
        clean(part, id)
        if (part.classList.contains('glass-pane')) {
          this.#blocks.add('glass')
          part.setAttribute('class', 'glass')
        }
      }
      return { shapes, words }
    }
    const big = parts(wide, name)
    let shapes = big.shapes
    if (small) {
      const other = parts(small, name).shapes
      const isSame = other.map((part) => part.outerHTML).join() === shapes.map((part) => part.outerHTML).join()
      if (!isSame) {
        this.#blocks.add('onlyWide')
        for (const part of shapes) part.classList.add('on-wide')
        const onPhone = parts(small, `${name}-phone`).shapes
        for (const part of onPhone) part.classList.add('on-phone')
        shapes = [...shapes, ...onPhone]
      }
    }
    if (!big.words) return shapes
    return [...shapes, this.#buttonWords(wide.words)]
  }

  #buttonWords(text: string): Element {
    this.#blocks.add('words')
    this.#use({ family: HANKEN, weight: 600, italic: false, text })
    return this.#make('span', { class: 'words' }, text)
  }

  #solid(wide: Thing, small: Thing | undefined, name: string): Node[] {
    this.#blocks.add('solid')
    const shape = (thing: Thing) => ({ across: placeOf(thing).width, spec: specOf(thing, movesOf(thing, 'always'), 1) })
    const [big, other] = [shape(wide), small && shape(small)]
    const isOther = other && (Math.abs(other.spec.wide - big.spec.wide) > 0.01 || Math.abs(other.spec.tall - big.spec.tall) > 0.01)
    this.#solids[name] = { wide: big, ...(isOther && { phone: other }) }
    const { wrap } = wide.solid!
    let words: Element[] = []
    if (wrap) {
      this.#blocks.add('words')
      const span = this.#make('span', { class: 'words wrapped' }, wide.words)
      const face: WordStyle | null = wrap.face ? { font: 'heading', face: wrap.face, text: wide.words } as WordStyle : null
      const lines = face ? this.#fontLines(face) : []
      if (!face) this.#use({ family: HANKEN, weight: 600, italic: false, text: wide.words })
      if (face && !lines.some((line) => line.startsWith('font-family'))) lines.push(`font-family: ${sayFamily(fontStyle(face).fontFamily!, this.#ownFonts)}`)
      if (face && !lines.some((line) => line.startsWith('font-weight'))) lines.push('font-weight: 400')
      const own = this.#wordsSpan(wide)?.style.color
      this.#css.wide.push(rule(`.${name} .words`, [...lines.filter((line) => !line.startsWith('line-height')), ...(own && !own.startsWith('var') ? [`color: ${own}`] : [])]))
      words = [span]
    } else if (kindOf(wide) === 'button') {
      words = [this.#buttonWords(wide.words)]
    }
    return [this.#make('span', { class: `solid solid-${wide.look}` }, this.#make('span', { class: 'solid-shadow' }), this.#make('canvas', { 'aria-hidden': 'true' }), ...words)]
  }

  #ripple(wide: Thing, small: Thing | undefined, name: string): Element[] {
    const still = { current: null }
    const draw = (thing: Thing, id: string) => {
      const [ripple] = this.#draw(<Ripple thing={thing} circle={still} />)
      if (ripple) clean(ripple, id)
      return ripple
    }
    const big = draw(wide, `${name}-ring`)
    if (!big) return []
    this.#blocks.add('ripple')
    this.#parts.add('ripple')
    const other = small && draw(small, `${name}-ring`)
    if (!other || other.outerHTML === big.outerHTML) return [big]
    this.#blocks.add('onlyWide')
    const onPhone = draw(small!, `${name}-ring-phone`)
    big.classList.add('on-wide')
    onPhone.classList.add('on-phone')
    return [big, onPhone]
  }

  // --- Small things ---

  #make(name: string, attributes: Record<string, string>, ...inside: (Node | string)[]): Element {
    const element = this.#page.createElement(name)
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value)
    element.append(...inside)
    return element
  }

  /** A link to another page is a file, and to a slide on it a # with its name. */
  #link(element: Element, goesTo: string) {
    if (isWeb(goesTo)) {
      element.setAttribute('href', goesTo)
      element.setAttribute('target', '_blank')
      element.setAttribute('rel', 'noopener')
      return
    }
    const page = this.#files.get(goesTo)
    element.setAttribute('href', page ? `${page}#${this.#spot(goesTo)}` : '#')
  }

  #use(font: Used) {
    this.#used.push(font)
  }

  #styles(fonts: string, onPhones = true): string {
    const blocks = (Object.keys(BLOCKS) as Block[]).filter((block) => this.#blocks.has(block)).map((block) => BLOCKS[block])
    const sample = this.#sample ? sampleStyles() : { wide: '', phone: [] }
    const both = this.#blocks.has('onlyWide')
    const phone = [
      PHONE_BASE,
      ...(both ? [rule('.on-wide', ['display: none !important']), rule('.on-phone', ['display: revert !important'])] : []),
      ...sample.phone,
      ...(this.#blocks.has('logo') && this.#blocks.has('nav')
        ? [
            rule('.logo + .pages', [
              'top: auto',
              'bottom: calc(16px + env(safe-area-inset-bottom))',
              'left: 50%',
              'max-width: calc(100% - 24px)',
              'translate: -50%',
            ]),
          ]
        : []),
      ...(this.#blocks.has('photo') ? [rule('img.thing,\n.thing img', ['object-fit: cover'])] : []),
      ...this.#css.phone,
    ]
    return [
      `/* ${NOTE} */\n`,
      BASE,
      ...blocks,
      sample.wide,
      ...this.#css.wide,
      media('(hover: hover)', this.#css.over),
      ...this.#css.press,
      onPhones && `/* On a phone, everything goes below each other. */\n${media('(width < 600px)', phone)}`,
      fonts && `/* Fonts. Their licenses are in licenses.txt. */\n${fonts}`,
    ]
      .filter(Boolean)
      .join('\n')
  }
}

/** How big a heading is, or 0 for anything else. */
const headingSize = ({ content, scale }: Thing) => (content?.type === 'text' && content.font === 'heading' ? sizeOfWords(content) * scale : 0)

const firstFamily = (family: string) => family.split(',')[0].replace(/['"]/g, '')

/** What a page is about: its first text that is more than a few words. */
function aboutOf(body: Node[]): string | undefined {
  const texts = body.flatMap((node) => (node instanceof Element ? [...node.querySelectorAll('p')] : [])).map(spoken)
  const text = texts.find((words) => words.length > 20)
  return text && text.length > 155 ? `${text.slice(0, 154).replace(/\s+\S*$/, '')}…` : text
}

const TYPES: Record<string, string> = { svg: 'image/svg+xml', jpg: 'image/jpeg' }

/** A file as one long address that has the whole file in it. */
function asAddress(name: string, bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const ending = name.split('.').pop()!
  const type = TYPES[ending] ?? (name.startsWith('fonts/') ? `font/${ending}` : `image/${ending}`)
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(new Blob([bytes], { type }))
  })
}

/** What is read aloud, with a space where a line ends. */
const spoken = (element: Element) => aloud(element).replace(/\s+/g, ' ').trim()
const aloud = (node: Node): string =>
  node.nodeType === 3 ? node.textContent! : (node as Element).localName === 'br' ? ' ' : [...node.childNodes].map(aloud).join('')

/** Shorter numbers, and names that say what they belong to instead of the ones React made up. */
function clean(root: Element, name: string) {
  const ids = new Map<string, string>()
  const all = [root, ...root.querySelectorAll('*')]
  const next = namer()
  for (const part of all) {
    if (!part.id) continue
    const end = /(cast|light|edge|sheen)$/.exec(part.id)?.[0] ?? (part.localName === 'mask' ? 'pen' : 'shape')
    ids.set(part.id, next(`${name}-${end}`))
    part.id = ids.get(part.id)!
  }
  for (const part of all) {
    for (const { name: key, value } of [...part.attributes]) {
      if (key === 'id' || key === 'class') continue
      const fill = /^fill: ?([^;]+);?$/.exec(value)?.[1]
      if (key === 'style' && fill && !fill.includes('var')) {
        part.removeAttribute('style')
        part.setAttribute('fill', toHex(fill))
        continue
      }
      const text = value.replace(/url\(["']?#([^)"']+)["']?\)/g, (_, id: string) => `url(#${ids.get(id) ?? id})`)
      part.setAttribute(key, roundAll(text).replace(/;$/, ''))
    }
  }
}

/** The browser turns #0f2ef1 into rgb(15, 46, 241). This turns it back. */
const toHex = (color: string) => {
  const parts = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)
  return parts ? `#${parts.slice(1).map((part) => Number(part).toString(16).padStart(2, '0')).join('')}` : color
}

const toShort = (value: unknown) =>
  JSON.stringify(value, (_, part: unknown) => (typeof part === 'number' ? Math.round(part * 1e4) / 1e4 : part))

/** Made by vite.solids.config.ts, next to the app. */
async function fetchEngine(): Promise<Uint8Array<ArrayBuffer>> {
  const answer = await fetch('/export/3d.js')
  if (!answer.ok || !answer.headers.get('content-type')?.includes('javascript')) throw new Error('No 3D engine')
  return new Uint8Array(await answer.arrayBuffer())
}

const readme = (title: string, files: TextFile[]) => `${title}
${'='.repeat(title.length)}

Open index.html in any browser to see your website.

To put it online, upload everything in this folder to any web host.
Keep the files together: the pages look for the others by name.

${files.map(({ name }) => `${name.padEnd(20)} ${name.endsWith('.html') ? 'a web page' : name.endsWith('.css') ? 'how everything looks, and where it is' : 'what moves when you touch it'}`).join('\n')}

${NOTE}
`
