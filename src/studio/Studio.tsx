import { Activity, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { ColorPicker } from '../draw/ColorPicker'
import { newHistory, record, redo, undo, type History } from '../draw/history'
import { DEFAULT_THINNING, type InkPoint } from '../ink/stroke'
import { burst } from '../mosaic/burst'
import { throughCurtain } from '../mosaic/curtain'
import { PageFrame } from '../page/PageFrame'
import { wayDown } from '../page/wayDown'
import { SlideGround } from '../page/SlideGround'
import { sizeOf, type Point } from '../shape/geometry'
import { Canvas } from './Canvas'
import { ButtonIcon, ContrastIcon, HideIcon, LinkArrowIcon, PersonIcon, PhoneIcon, PictureIcon, PlayIcon, ShareIcon, ShowIcon, WordsIcon } from './icons'
import { isNarrow, isTablet, thisScreen, useNarrow } from './hands'
import { openOwnFonts, ownFamilies } from './ownFonts'
import type { PdfPage } from './pdf'
import { addPicture, keepNew, type Added } from './pictures'
import { sizeOfText } from './measure'
import { ShapesCard } from './ShapesCard'
import { PhoneButton, PhoneFrame, PhonePicker } from './PhoneFrame'
import { phoneCalled, phoneStyle } from './phones'
import { useScreen } from './useScreen'
import { useTwoFingers } from './useTwoFingers'
import { Popover } from '../draw/Popover'
import { WordsCard } from './WordsCard'
import { LinkLayer, type Pull } from './LinkLayer'
import { Palette } from './Palette'
import { beginReshaping, findCircled, finishReshaping, type Circled, type Reshaping } from './reshaping'
import { pickCircled } from './circle'
import { paletteOf, type Design, type Look } from './designs'
import { fontReady, type WordStyle } from './fonts'
import { LinkCard } from './LinkCard'
import { linkName, linkOf, setLink, type LinkFrom } from './links'
import { useSaving, type Opened } from './save'
import { useCloser } from './useCloser'
import { useGlide } from './useGlide'
import { firstOnDesk } from './desk'
import { useNear } from './useNear'
import { useSync, type AccountView } from './useSync'
import { useSettings, ZOOM, type Tool } from './settings'
import {
  addBackdrops,
  addSlide,
  type Backdrop,
  changeSlide,
  copySlide,
  EMPTY_SITE,
  isFree,
  MOST_SLIDES,
  moveSlide,
  ownTemplates,
  PAGE_WIDTH,
  removeSlide,
  SAMPLE_SITE,
  type Site,
  slideToShow,
  stretchSlide,
  menuOf,
  webPages,
  type Written,
} from './site'
import { routeOf } from '../motion/routes'
import { brandOf } from './brand'
import { Logo, MadeWith, OwnBrand } from './Logo'
import { LogoCard, type Branded } from './LogoCard'
import { STEPPED } from './closer'
import { asDrawn, keepLogo, logoFrom, offSheet, onSheet, SHEET, sheetFor, type OwnLogo } from './ownLogo'
import { ShareCard } from './ShareCard'
import { CodeCard } from './CodeCard'
import { showPart } from './showPart'
import { MenuCard } from './SiteMenu'
import { SlideStrip } from './SlideStrip'
import { Stage } from './Stage'
import { StretchHandle } from './StretchHandle'
import { Board, Cell } from './Board'
import { Corners } from './Corners'
import { cornerFor, edgeFor, isCorner, isUpright, makeRoom, stripOn, type Edge } from './dock'
import './studio.css'
import type { News } from './sync'
import { fillSlide, redesign, restyleSite, styleReady, type LayoutName } from './templates'
import { Starter, TemplatesCard } from './Templates'
import { ThingMenu } from './ThingMenu'
import { Tour, type Stage as TourStage } from '../tour/Tour'
import { exampleBox, pretendAccount, SLIDES, type Practice } from '../tour/practice'
import type { Scene } from '../tour/steps'
import { addStroke, createContent, kindName, kindOf, placeOf, refit, thingAt, type Content, type Thing } from './things'
import { ThingView } from './ThingView'
import { Wall } from './Wall'
import { fillWebsite, type WebsiteName } from './websites'
import { Website } from './Website'
import { Zoom } from './Zoom'

const Reshape = lazy(() => import('./Reshape').then((all) => ({ default: all.Reshape })))

const TAP = 8 // page units; a mark smaller than this is a tap
const NUDGE = 48 // page units
const HALF = 110 // page units; about half as wide as a new button
const JUMP = 500 // ms in which See website can still jump to your slide
const PAUSE = 900 // ms after a stroke before the menu and tools return, so they never get in the way

const HERE = 'here' // the website on screen, when your account does not have it yet
const LOGO_SAVED = 'Saved as your logo. See website shows it at the top.'
const NO_ACCOUNT = 'Your account can’t be reached, so nothing changed. Try again when you’re online.'

type Making = { before: History<Site>; dark: boolean }

const NEWS: Record<News, string> = {
  updated: 'Updated from your other device.',
  both: 'Your other device changed this too, so both are kept. Tap your letter to switch.',
  added: 'This website is now in your account, next to your others. Tap your letter to switch.',
}

/** The whole app: the slide you are drawing, with the tools floating over it. */
const TEMPLATE_FILES = [
  'image/*,.svg,application/pdf,.pdf,.pptx,.potx,.ppsx,.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.presentationml.template',
].join()
const CANNOT_OPEN: Record<string, string> = {
  LockedPdf: 'That PDF has a password. Save it without one, and try again.',
  LockedPowerPoint: 'That PowerPoint has a password. Save it without one, and try again.',
  OldPowerPoint: 'That is an older kind of PowerPoint. Save it as .pptx or PDF, and try again.',
}

/** The tour: a practice website in place of yours, and what to do when it is over. */
export type Touring = { practice: Practice; from: string | null; onEnd: (stoppedAt: string | null) => void }

export function Studio({ opened, tour }: { opened: Opened; tour?: Touring }) {
  const [work, setWork] = useState(() => newHistory(opened.site))
  // While you make your logo: how everything was, for when you change your mind. A reload halfway goes on with it.
  const [making, setMaking] = useState<Making | null>(() => {
    const before = offSheet(opened.site)
    if (before === opened.site) return null
    return { before: newHistory(before), dark: opened.site.logo?.light ?? false }
  })
  const [settings, change] = useSettings(tour ? { inSight: true, draws: false } : undefined)
  const [tablet] = useState(() => isTablet(thisScreen()))
  const draws = settings.draws ?? tablet
  // On an iPad a finger scrolls, because there is a Pencil to draw with. Anywhere else there is not.
  const byHand = draws && !tablet
  const others = useMemo(() => (byHand ? ['mouse', 'touch'] : []), [byHand])
  const [held, setHeld] = useState(false) // what is chosen was tapped, not just drawn, so a mouse or a finger moves it
  const [tool, setTool] = useState<Tool>('pencil')
  const [chosenId, choose] = useState<number | null>(null)
  const [drawing, setDrawing] = useState(false)
  const [trying, setTrying] = useState(false)
  const narrow = useNarrow()
  const [onPhone, setOnPhone] = useState(false) // See website, the way it looks on a phone
  const asPhone = trying && onPhone && !narrow
  const phone = phoneCalled(settings.phone)
  const screen = useScreen()
  const [picking, setPicking] = useState<DOMRect | null>(null) // the list of phones
  const [pull, setPull] = useState<Pull | null>(null)
  const [circling, setCircling] = useState(false)
  const [missed, setMissed] = useState(false)
  const [welcomed, setWelcomed] = useState(false) // the welcome shows once, for a few seconds
  // What you circled, or are giving a web address.
  const [linking, setLinking] = useState<Linking | null>(null)
  const [routing, setRouting] = useState<number | null>(null) // the thing you are drawing a path for
  const [reshaping, setReshaping] = useState<Reshaping | null>(null) // what you circled, as shapes
  const [adding, setAdding] = useState<DOMRect | null>(null)
  const drawnInTour = useRef<number | null>(null) // what you drew during the tour
  const stash = useRef<History<Site> | null>(null) // the practice website, while the tour shows an empty one
  const [shaping, setShaping] = useState<DOMRect | null>(null)
  const [changing, setChanging] = useState<Changing | null>(null)
  const [designing, setDesigning] = useState<Designing | null>(null)
  const designs = useRef(0) // counts, so that every time is its own step to undo
  const [notice, setNotice] = useState('')
  const [opening, setOpening] = useState('') // what to say while a template is being opened
  const writing = useRef(0) // goes up when you finish writing, so that undo never goes back further
  const pictureInput = useRef<HTMLInputElement>(null)
  const templateInput = useRef<HTMLInputElement>(null)
  const pictureFor = useRef<string | null>(null) // a picture on the slide to replace; null adds a new one
  const lastTap = useRef(-Infinity)
  const [openSlide, setOpenSlide] = useState('')
  const [menu, setMenu] = useState<DOMRect | null>(null)
  const [sharing, setSharing] = useState<DOMRect | null>(null)
  const [keeping, setKeeping] = useState(false) // your logo is on its way
  const [coding, setCoding] = useState(false) // Share turned into the code
  const [branding, setBranding] = useState<DOMRect | null>(null) // your logos
  const [colorAnchor, setColorAnchor] = useState<DOMRect | null>(null)
  const timer = useRef(0)
  const fresh = useRef<number | null>(null) // drawn, but the Pencil is not resting yet
  const [born, setBorn] = useState<number | null>(null)
  const scroller = useRef<HTMLElement>(null)
  const glide = useGlide(
    settings.zoom,
    useCallback(() => scroller.current!, []),
    (zoom) => {
      change({ zoom })
      // Above 100% there is no room for your slides at the side, so they go to the top until there is.
      const { strip, stripHome } = settings
      if (zoom > 1 && isUpright(strip)) dockSlides('top', strip)
      else if (zoom <= 1 && stripHome) dockSlides(stripHome)
    },
  )
  const { gliding } = glide
  const hovers = useNear(scroller, settings.inSight)
  const [desk, setDesk] = useState('') // the slide the wall around it was made for
  // See website opens at the slide you were on. That jump is not you scrolling.
  const switched = useRef(-Infinity)
  useLayoutEffect(() => {
    switched.current = performance.now()
    scroller.current!.closest('.studio')!.removeAttribute('data-down')
  }, [trying])
  // The header makes room while you scroll down. Straight on the page, so scrolling never waits for React.
  useEffect(() => {
    const page = scroller.current!
    const isDown = wayDown()
    const look = () => {
      const down = isDown(page.scrollTop, page.scrollHeight - page.clientHeight, gliding.current || performance.now() - switched.current < JUMP)
      page.closest('.studio')!.toggleAttribute('data-down', down)
    }
    page.addEventListener('scroll', look, { passive: true })
    return () => page.removeEventListener('scroll', look)
  }, [gliding])

  useEffect(() => () => clearTimeout(timer.current), [])

  const site = work.present
  const latest = useRef(site)
  const [saving, saveNow] = useSaving(opened, site, !!tour)
  const [, redraw] = useState(0)
  const [pretend] = useState(() => tour && pretendAccount('you@example.com', tour.practice.site, () => redraw((n) => n + 1)))
  const real = useSync(opened, making?.before.present ?? site, {
    busy: making !== null || drawing || !!changing || !!pull || !!linking || !!reshaping || !!opening,
    onReplace: (next) => {
      choose(null)
      setChanging(null)
      setPull(null)
      setLinking(null)
      setReshaping(null)
      setMaking(null)
      setWork(newHistory(next)) // steps from the other one would make no sense here
      latest.current = next
    },
    onNews: (news) => setNotice(NEWS[news]),
  })
  const account = pretend ?? real
  // Undo can take away the slide you are on, or the thing you chose.
  const sheet = useMemo(() => making && sheetFor(making.dark), [making])
  const slide = sheet ?? site.slides.find((s) => s.id === openSlide) ?? site.slides[0]
  const things = useMemo(
    () => {
      const here = site.things.filter((t) => t.slide === slide.id)
      return slide.id === SHEET ? here.map(asDrawn) : here
    },
    [site.things, slide.id],
  )
  const closer = useCloser({
    area: () => scroller.current,
    target: () => scroller.current?.querySelector<HTMLElement>('.cell.open > .page-frame'),
    on: sheet !== null,
    draws: byHand,
  })
  useTwoFingers(scroller, (byHand || (routing !== null && !draws)) && !trying && !sheet)
  // Zoomed out, the other slides lie around it, and you can work on any of them.
  const spots = sheet ? 1 : Math.min(glide.many, site.slides.length)
  const at = Math.max(0, site.slides.indexOf(slide))
  const many = spots > 1
  const [lastFirst, setLastFirst] = useState(0)
  const first = firstOnDesk(lastFirst, at, spots, site.slides.length)
  if (first !== lastFirst) setLastFirst(first)
  // The slides you would see at 50% are made ahead, while nothing else happens. So when there is room for them
  // they are there at once.
  const ahead = firstOnDesk(first, at, 4, site.slides.length)
  const onDesk = sheet ? [sheet] : site.slides.slice(first, first + spots)
  const ready = sheet ? [sheet] : site.slides.filter((s, i) => (i >= ahead && i < ahead + 4) || glide.leaving.has(s.id))
  const pages = useMemo(() => webPages(site.slides), [site.slides])
  const page = pages.find((p) => p.includes(slide)) ?? pages[0]
  const chosen = things.find((t) => t.id === chosenId)
  const style = { color: settings.color, size: settings.size, thinning: DEFAULT_THINNING }

  /** Every change to the website goes through here, so that all of them can be undone. */
  const update = useCallback((change: (site: Site) => Site, gesture?: string) => {
    setWork((all) => record(all, change(all.present), gesture))
  }, [])
  const changeThing = useCallback(
    (thing: Thing, gesture?: string) =>
      update(
        (all) => ({ ...all, things: all.things.map((t) => (t.id === thing.id ? thing : t)) }),
        gesture,
      ),
    [update],
  )
  useLayoutEffect(() => {
    latest.current = site
  }, [site])
  const closePull = useCallback(() => setPull(null), [])
  const closeSharing = useCallback(() => {
    setSharing(null)
    setCoding(false)
  }, [])
  const closePicking = useCallback(() => setPicking(null), [])
  const closeBranding = useCallback(() => setBranding(null), [])
  const closeMenu = useCallback(() => setMenu(null), [])
  const closeLinking = useCallback(() => setLinking(null), [])
  const closeAdding = useCallback(() => setAdding(null), [])
  const closeShaping = useCallback(() => setShaping(null), [])
  const closeDesigning = useCallback(() => setDesigning(null), [])
  const removeThing = useCallback(
    (id: number, gesture?: string) =>
      update((all) => ({ ...all, things: all.things.filter((t) => t.id !== id) }), gesture),
    [update],
  )
  const closeChanging = useCallback(() => {
    setChanging(null)
    const gesture = `write ${writing.current}`
    writing.current += 1
    if (!changing || !('thing' in changing)) return
    // Without letters there is nothing left to see or to tap, so the words go too.
    const { content } = site.things.find((t) => t.id === changing.thing) ?? {}
    if (content?.type === 'text' && !content.text.trim()) removeThing(changing.thing, gesture)
  }, [changing, site.things, removeThing])
  /** Something you tap with a finger shows what you can do with it, whatever tool you held. */
  const chooseThing = useCallback((id: number, byPencil = false) => {
    choose(id)
    setHeld(!byPencil)
    if (!byPencil) setTool('pencil')
  }, [])

  const open = useCallback(
    (id: string) => {
      choose(null)
      setOpenSlide(id)
      if (!many) setDesk(id)
      // A later slide comes in from the right, an earlier one from the left.
      const [from, to] = [slide.id, id].map((one) => site.slides.findIndex((s) => s.id === one))
      scroller.current?.style.setProperty('--come', `${to === from ? 0 : to === -1 || to > from ? 1 : -1}`)
    },
    [site.slides, slide.id, many],
  )

  /** From an empty slide in See website, back to where you can put something on it. */
  const fillEmpty = useCallback(
    (id: string) => {
      setPicking(null)
      setSharing(null)
      setTrying(false)
      open(id)
    },
    [open],
  )

  /** As a visitor: scrolls to a slide on this web page, or opens the page it is on. */
  const goTo = useCallback(
    (id: string) => {
      if (page.some((s) => s.id === id)) showPart(id, 'smooth')
      open(id)
    },
    [page, open],
  )

  // A new slide starts at its top, and a web page at the slide you came for.
  const shown = trying ? page[0].id : slide.id
  const wanted = useRef(slide.id)
  useLayoutEffect(() => {
    wanted.current = slide.id
  }, [slide.id])
  useLayoutEffect(() => {
    const view = scroller.current!
    const cell = view.querySelector('.board.many .cell.open')
    if (cell) return comeInSight(view, cell)
    view.scrollTo({ top: 0, behavior: 'instant' })
    if (!trying || wanted.current === shown) return
    // The page only gets its full height after it has been measured, a moment from now.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => showPart(wanted.current, 'instant'))
    })
    return () => cancelAnimationFrame(frame)
  }, [shown, trying, asPhone])

  // With a keyboard, Backspace does the same as the bin.
  // The menu only hides while you pull an arrow out of it: the arrow follows the finger that holds its button.
  const pulling = pull !== null && pull.pointerId !== null && 'thing' in pull.from && pull.from.thing === chosen?.id
  const canDelete = chosen && routing === null && !reshaping && !designing && !changing && !linking && !pull && !trying ? chosen.id : null
  useEffect(() => {
    if (canDelete === null) return
    const press = (event: KeyboardEvent) => {
      if (event.key !== 'Backspace' && event.key !== 'Delete') return
      if ((event.target as Element).closest('input, textarea, select, .popover')) return
      event.preventDefault()
      removeThing(canDelete)
    }
    addEventListener('keydown', press)
    return () => removeEventListener('keydown', press)
  }, [canDelete, removeThing])

  // With a keyboard, undo works as in any other app. Renewed every time, so it always knows the latest work.
  const canUndoByKey = routing === null && !reshaping && !opening && !changing && !linking && !pull && !trying && !adding && !branding && !shaping && !designing && !menu && !colorAnchor
  useEffect(() => {
    if (!canUndoByKey) return
    const press = (event: KeyboardEvent) => {
      if ((event.target as Element).closest('input, textarea, select, .popover')) return
      if (event.defaultPrevented || document.querySelector('.popover')) return // that closes first
      if (event.key === 'Escape') return choose(null)
      const key = event.key.toLowerCase()
      if (!(event.metaKey || event.ctrlKey) || (key !== 'z' && key !== 'y')) return
      event.preventDefault()
      const again = key === 'y' || event.shiftKey
      if ((again ? work.future : work.past).length > 0) step(again ? redo : undo)
    }
    addEventListener('keydown', press)
    return () => removeEventListener('keydown', press)
  })

  /** A tap on the slide lets go of what you chose or, if nothing was, changes what is there. */
  const nothingChosen = !chosen
  const tapSlide = useCallback(
    (x: number, y: number) => {
      choose(null)
      // Safari sends a click after a tap with the Pencil, which was already handled.
      const again = performance.now() - lastTap.current < 500
      lastTap.current = performance.now()
      const part = changeableAt(x, y)
      if (again || !part || (draws && !nothingChosen)) return
      setDrawing(false)
      setChanging({
        part: part.dataset.change!,
        kind: part.dataset.kind as 'words' | 'picture' | 'art',
        name: part.dataset.called!,
        words: part.dataset.empty ? '' : (part.textContent ?? ''),
        anchor: beside(onScreen(part), 250),
      })
    },
    [nothingChosen, draws],
  )

  /** Your own words or picture instead of the sample's. Without one, the sample's come back. */
  function changePart(which: 'words' | 'pictures', part: string, to: string | undefined, gesture?: string) {
    update((all) => {
      const { [part]: _, ...others } = all.slides.find((s) => s.id === slide.id)?.[which] ?? {}
      const { [part]: _width, ...widths } = all.slides.find((s) => s.id === slide.id)?.widths ?? {}
      return changeSlide(all, slide.id, { [which]: to === undefined ? others : { ...others, [part]: to }, ...(which === 'pictures' && { widths }) })
    }, gesture)
  }

  /** The middle of what you see, or the nearest free spot below or above it. */
  function freeSpot(): Point {
    const [x, y] = middleOfView(slide.height)
    // Boxes and photos are meant to have other things on top of them.
    const others = things.filter((t) => kindOf(t) !== 'box' && t.content?.type !== 'picture').map(placeOf)
    const free = (at: number) =>
      others.every((o) => x + HALF < o.left || x - HALF > o.left + o.width || at < o.top - NUDGE || at > o.top + o.height + NUDGE)
    const steps = Array.from({ length: 40 }, (_, i) => (i % 2 ? i + 1 : -i) * (NUDGE / 2))
    const spots = steps.map((step) => y + step).filter((at) => at > 80 && at < slide.height - 80 && inSight([x, at]))
    return [x, spots.find(free) ?? y]
  }

  function addContent(content: Content) {
    const thing = createContent(content, slide.id, freeSpot())
    update((all) => ({ ...all, things: [...all.things, thing] }))
    setTool('pencil')
    choose(thing.id)
    return thing.id
  }

  /** What it was made of leaves the slide, or visitors would see it twice. Undo brings all of it back. */
  function saveLogo(logo: OwnLogo, problem: string) {
    const used = new Set(logo.drawn?.map((t) => t.id))
    update((all) => ({ ...all, logo, things: all.things.filter((t) => !used.has(t.id)) }))
    choose(null)
    setNotice(problem || LOGO_SAVED)
  }

  /** Opens a sheet of its own for your logo, with the parts it was made of or with nothing on it. */
  function makeLogo(before: History<Site>, fresh: boolean) {
    const { logo, things } = before.present
    const parts = logo && !fresh ? onSheet(logo) : []
    setBranding(null)
    setNotice('')
    setTool('pencil')
    choose(null)
    circle(false)
    setMaking({ before, dark: !fresh && (logo?.light ?? false) })
    setWork(newHistory({ ...before.present, things: [...things, ...parts] }))
  }

  async function editLogo(id: string, fresh: boolean) {
    if (id === HERE || id === account?.open) return makeLogo(work, fresh)
    setBranding(null)
    if (await account!.onOpen(id)) makeLogo(newHistory(latest.current), fresh)
    else setNotice(NO_ACCOUNT)
  }

  /** One step to undo, however long you worked on it. */
  async function finishLogo(before: History<Site>) {
    if (things.length === 0) return setNotice('There is nothing on the sheet yet.')
    setKeeping(true)
    try {
      const { logo, saved } = await keepLogo(await logoFrom(things), things)
      setWork(record(before, { ...before.present, logo }))
      closeSheet()
      setNotice(saved ? LOGO_SAVED : 'This device has no room to save that logo. It will be gone when you leave.')
    } catch {
      setNotice('This could not be made into a logo.')
    }
    setKeeping(false)
  }

  function closeSheet() {
    setMaking(null)
    choose(null)
    setChanging(null)
    setAdding(null)
    setShaping(null)
    setColorAnchor(null)
  }

  async function changeLogo(id: string, logo: OwnLogo | undefined) {
    if (id !== HERE && id !== account?.open) return account!.onLogo(id, logo)
    update((all) => ({ ...all, logo }))
    return true
  }

  function addWords() {
    setAdding(null)
    const words = { text: 'Your words', font: 'heading' as const }
    const color = slide.design ? paletteOf(slide.design).ink : slide.ground === 'work' ? '#ffffff' : '#14161c'
    const size = sizeOfText(words)
    const [left, top] = toScreen(freeSpot())
    const { zoom } = canvasOnScreen()
    const anchor = new DOMRect(left, top - (size.height * zoom) / 2, 0, size.height * zoom)
    setChanging({ thing: addContent({ type: 'text', ...words, color, ...size }), anchor: beside(anchor, 310) })
  }

  function addShape(make: (slide: string, spot: Point) => Thing) {
    setShaping(null)
    setTool('pencil')
    const thing = make(slide.id, freeSpot())
    update((all) => ({ ...all, things: [...all.things, thing] }))
    choose(thing.id)
  }

  /** Without a Pencil to circle it, a part of the slide gets its link from the card you change it with. */
  function linkPart(changed: string) {
    const [part] = changed.split('/') // the name of a mug belongs to that mug
    const name = document.querySelector<HTMLElement>(`.cell.open [data-part="${part}"]`)?.dataset.name ?? 'Link'
    const from = { slide: slide.id, part, name }
    setChanging(null)
    setLinking({ from, anchor: anchorFor(from), typing: false })
  }

  /** The iPad asks where the picture comes from: your photos, the camera or a file. */
  function askForPicture(part: string | null) {
    setAdding(null)
    setChanging(null)
    pictureFor.current = part
    pictureInput.current?.click()
  }

  const askForTemplate = useCallback(() => templateInput.current?.click(), [])

  async function takePicture(file: File) {
    const part = pictureFor.current
    try {
      const { file: name, width, height, saved } = await addPicture(file)
      setNotice(saved ? '' : 'This device has no room to save that picture. It will be gone when you leave.')
      if (part) return changePart('pictures', part, name)
      const scale = Math.min(1, 460 / Math.max(width, height))
      addContent({
        type: 'picture',
        file: name,
        about: '',
        behind: false,
        width: width * scale,
        height: height * scale,
      })
    } catch {
      setNotice('That file could not be opened as a picture.')
    }
  }

  const isBlank = !sheet && !slide.design && isFree(site, slide.id)
  const isNew = !sheet && site.slides.length === 1 && isFree(site, slide.id)
  // A new slide follows the ones you already gave a template.
  const siteLook = useMemo<Look | null>(() => {
    const design = site.slides.find((s) => s.design)?.design
    return design ? { palette: design.palette, style: design.style } : null
  }, [site.slides])

  const yours = useMemo(() => ownTemplates(site), [site])

  function toggleDesigning() {
    if (designing) setDesigning(null)
    else openDesigning()
  }

  /** Your slides and the tools never lie on top of each other. Tools that had to leave go back once they can. */
  function dockSlides(edge: Edge, stripHome: Edge | null = null) {
    const wish = settings.pushedFrom ?? settings.spot
    const { spot, strip } = makeRoom(wish, stripOn(edge, innerWidth), 'strip', innerWidth > innerHeight)
    change({ spot, strip, stripHome, pushedFrom: spot === wish ? null : wish })
  }

  function openDesigning() {
    setMenu(null)
    choose(null)
    circle(false)
    setAdding(null)
    setDesigning({ fills: isFree(site, slide.id) ? slide.id : null, step: `design ${(designs.current += 1)}` })
  }

  /** Puts a template on this slide while it is still free, and on a new one otherwise. */
  function pickTemplate(layout: LayoutName, look: Look | null) {
    const step = designing?.step ?? `design ${(designs.current += 1)}`
    const free = designing ? designing.fills : slide.id
    const { site: roomy, id } = free ? { site, id: free } : addSlide(site, slide.id)
    update(() => fillSlide(roomy, id, layout, look, sizeOfText), step)
    if (!free) open(id)
    // The card stays, to try others and to pick the colors. It all counts as one step to undo.
    setDesigning({ fills: id, step })
  }

  /** A new website gets all the slides of a template at once, and then you change what you like. */
  function pickWebsite(name: WebsiteName, look: Look | null = null) {
    setDesigning(null)
    const made = fillWebsite(site, name, sizeOfText, look)
    update(() => made)
    setNotice(`Your ${made.slides.length} slides are ready. Tap anything to change it.`)
  }

  /** Puts on the screen what a step of the tour is about. Everything else closes first, so each step begins the same. */
  function setScene(scene: Scene) {
    if (!tour) return
    const { practice } = tour
    setMenu(null)
    closeSharing()
    setPicking(null)
    setBranding(null)
    setAdding(null)
    setShaping(null)
    setDesigning(null)
    setChanging(null)
    setColorAnchor(null)
    setLinking(null)
    setPull(null)
    setReshaping(null)
    circle(false)
    setNotice('')
    setTool('pencil')
    setDrawing(false)

    // The templates only show on an empty website, so the practice one waits aside meanwhile.
    const blank = scene.slide === 'blank'
    let now = work
    if (blank) {
      stash.current ??= work
      now = newHistory({ ...EMPTY_SITE, name: 'Practice website' })
    } else if (stash.current) {
      now = stash.current
      stash.current = null
    }
    if (making && scene.on !== 'logo') {
      now = making.before
      setMaking(null)
    }
    // What the step is about has to be there, even if you deleted it on the way.
    const missing = (id: number) => !now.present.things.some((t) => t.id === id)
    const name = scene.reshape ?? (scene.thing !== 'yours' ? scene.thing : undefined)
    const original = name && practice.site.things.find((t) => t.id === practice.things[name])
    if (original && missing(original.id)) now = { ...now, present: { ...now.present, things: [...now.present.things, original] } }
    let mine = drawnInTour.current
    if (scene.thing === 'yours' && (mine === null || missing(mine))) {
      const made = addStroke([], null, exampleBox(SLIDES.yours), style, 'smooth', SLIDES.yours)
      const box = { ...made.things[0], kind: 'button' as const, words: 'My button', fill: style.color }
      mine = drawnInTour.current = box.id
      now = { ...now, present: { ...now.present, things: [...now.present.things, box] } }
    }
    setWork(now)
    if (scene.on === 'logo' && !making) makeLogo(now, !now.present.logo)

    const website = scene.on === 'website' || scene.on === 'phone'
    setTrying(website)
    setOnPhone(scene.on === 'phone')
    const small = !!scene.small
    if ((settings.draws ?? false) !== !!scene.draws || isCorner(settings.spot) !== small) {
      change({ draws: !!scene.draws, spot: small ? cornerFor(settings.spot) : edgeFor(settings.spot) })
    }
    if (scene.on !== 'logo') {
      const id = blank ? EMPTY_SITE.slides[0].id : SLIDES[scene.thing === 'yours' ? 'yours' : scene.slide && scene.slide !== 'blank' ? scene.slide : 'home']
      setOpenSlide(id)
      if (!many) setDesk(id)
    }
    const picked = scene.thing === 'yours' ? mine : (scene.thing && practice.things[scene.thing]) ?? null
    choose(picked)
    setHeld(picked !== null)
    if (scene.reshape) {
      const id = practice.things[scene.reshape]
      // Reshape begins from what is on the screen, so it waits until the slide is there.
      setTimeout(() => {
        const element = document.querySelector<HTMLElement>(`.cell.open .canvas [data-thing="${id}"]`)
        if (!element) return
        const box = element.getBoundingClientRect()
        const around: Point[] = Array.from({ length: 24 }, (_, i) => {
          const turn = (i / 24) * Math.PI * 2
          return [box.left + box.width / 2 + Math.cos(turn) * box.width * 0.6, box.top + box.height / 2 + Math.sin(turn) * box.height * 0.6]
        })
        void reshape({ targets: [{ kind: 'thing', thing: id, element, box, slide: SLIDES.home }], circle: around })
      }, 450)
    }
  }
  const stage: TourStage = { set: setScene, tap: tapSlide, photo: tour?.practice.photo }

  /** Between the slide you make and See website. */
  function look(on: boolean, from = new DOMRect(innerWidth - 80, 38)) {
    throughCurtain(from.left + from.width / 2, from.top + from.height / 2, () => flushSync(() => setTrying(on)))
  }

  const pickStarter = (key: LayoutName | WebsiteName) =>
    isNew ? pickWebsite(key as WebsiteName) : pickTemplate(key as LayoutName, siteLook)

  /** Your own templates, made in Canva, PowerPoint, Figma or anything else. A PDF or PowerPoint brings its words along. */
  async function takeTemplates(files: File[]) {
    if (opening) return
    const room = MOST_SLIDES - site.slides.length + 1
    const pages: Backdrop[] = []
    let [saved, tooMany, missing] = [true, false, false]
    const keep = ({ saved: kept, ...page }: Added, words: Written[] = []) => {
      pages.push({ ...page, words })
      saved &&= kept
    }
    setNotice('')
    setOpening('Opening your template')
    try {
      for (const file of files) {
        const isSlides = /\.(ppt|pps|pot)[xm]?$/i.test(file.name) || /powerpoint|presentationml/.test(file.type)
        if (!isSlides && file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
          keep(await addPicture(file, 'page'))
          continue
        }
        const most = Math.max(1, room - pages.length)
        const onPage = (page: number, of: number) =>
          setOpening(of > 1 ? `Opening ${isSlides ? 'slide' : 'page'} ${page} of ${of}` : 'Opening your template')
        const read: { pages: PdfPage[]; left: number; missing?: boolean } = isSlides
          ? await (await import('./pptx')).readPptx(file, most, ownFamilies(), onPage)
          : await (await import('./pdf')).readPdf(file, most, ownFamilies(), onPage)
        for (const { picture, width, height, words } of read.pages) keep(await keepNew(picture, width, height), words)
        tooMany ||= read.left > 0
        missing ||= read.missing ?? false
      }
      putTemplates(pages)
      if (!saved) setNotice('This device has no room to save that template. It will be gone when you leave.')
      else if (tooMany) setNotice(`A website has room for ${MOST_SLIDES} slides, so the last pages were left out.`)
      else if (missing) setNotice('A chart or picture could not come along. Save it as a PDF to bring everything.')
    } catch (error) {
      setNotice(CANNOT_OPEN[error instanceof Error ? error.name : ''] ?? 'That file could not be opened. Try a PDF, PowerPoint, PNG, JPG or SVG.')
    } finally {
      setOpening('')
    }
  }

  function putTemplates(pages: Backdrop[]) {
    const step = designing?.step ?? `design ${(designs.current += 1)}`
    const now = latest.current // opening a PDF takes a while, and you may have gone on
    const added = addBackdrops(now, now.slides.some((s) => s.id === slide.id) ? slide.id : now.slides[0].id, pages)
    if (added.site === now) return setNotice('There is no room for more slides.')
    update(() => added.site, step)
    if (added.id !== slide.id) open(added.id)
    setDesigning(null)
  }

  async function changeDesign(design: Design) {
    await styleReady(design)
    update((all) => {
      const other = design.art !== slide.design?.art // another background takes the place of your own template
      const ready = other ? changeSlide(all, slide.id, { backdrop: undefined }) : all
      return redesign(ready, slide.id, design, sizeOfText)
    }, designing?.step)
  }

  /** Colors and letters are for every slide with a template, so that the whole website matches. */
  function changeLook(look: Look, part: keyof Look) {
    update((all) => {
      const fresh = slide.ground === 'empty' && !slide.design && !slide.backdrop
      const ready = fresh ? changeSlide(all, slide.id, { design: { ...look, art: 'plain' } }) : all
      return restyleSite(ready, { [part]: look[part] }, sizeOfText)
    }, designing?.step)
  }

  /** To the home page, once your work is safe. */
  async function goHome() {
    const kept = await saveNow()
    if (account && account.status !== 'saved') setNotice('Saving…')
    const sent = account ? await account.onLeave() : false
    if (kept || sent) location.assign('/')
    else setNotice('Your work could not be saved, so leaving now would lose it.')
  }

  function leaveFor(event: MouseEvent) {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return // in a tab of its own
    event.preventDefault()
    void goHome()
  }

  /** Undo or redo, and show the slide where it happened. */
  function step(move: typeof undo) {
    const next = move(work)
    if (!sheet) setOpenSlide(slideToShow(site, next.present, slide.id))
    setWork(next)
  }

  /** Makes a new slide in some way, and opens it. */
  function addAnd(make: (site: Site) => { site: Site; id: string }) {
    const added = make(site)
    update(() => added.site)
    open(added.id)
  }

  /** Opens or begins another website, once this one is safe in your account. */
  async function switchTo(change: Promise<boolean>) {
    setMenu(null)
    if (!(await change)) setNotice(NO_ACCOUNT)
  }

  function startOver(fresh: Site) {
    if (account) return void switchTo(account.onBegin(fresh))
    setMenu(null)
    update(() => fresh)
    open(fresh.slides[0].id)
  }

  /** Goes back to how this website was before. That is a change like any other, so you can undo it. */
  function bringBack(old: Site) {
    setMenu(null)
    update(({ name }) => ({ ...old, name }))
    if (!old.slides.some((s) => s.id === slide.id)) open(old.slides[0].id)
    else choose(null)
    setNotice('Your older version is back. Undo returns to what you had.')
  }

  /** Replaces what is on this slide, and leaves the others alone. */
  function setThings(next: Thing[]) {
    update((all) => ({ ...all, things: [...all.things.filter((t) => t.slide !== slide.id), ...next] }))
  }

  function startDrawing() {
    if (!draws) change({ draws: true }) // only a Pencil can do this, so there is one
    setWelcomed(true)
    clearTimeout(timer.current)
    setDrawing(true)
  }

  function stopDrawing() {
    timer.current = window.setTimeout(() => {
      setDrawing(false)
      const drawn = document.querySelector(`.canvas [data-thing="${fresh.current}"]`)
      if (drawn) {
        burst(drawn.getBoundingClientRect(), settings.color)
        setBorn(fresh.current)
      }
      fresh.current = null
    }, PAUSE)
  }

  function circle(on: boolean) {
    setCircling(on)
    setRouting(null)
    setMissed(false)
    if (on) choose(null)
  }

  /** Finds what was circled: something you drew, or a part of the slide. */
  function finishCircle(circled: Point[]) {
    setDrawing(false)
    if (routing !== null) return finishRoute(circled)
    if (circled.length === 0) return
    if (!circling) {
      const found = findCircled(circled)
      setMissed(!found)
      if (found) void reshape(found)
      return
    }
    const found = pickCircled(circled, whatYouSee())
    setMissed(!found)
    if (!found) return
    setCircling(false)
    const { from } = found
    const on = 'thing' in from ? site.things.find((t) => t.id === from.thing)?.slide : from.slide
    if (on) setOpenSlide(on)
    setLinking({ from: found.from, anchor: anchorFor(found.from), typing: false })
  }

  /** The line you drew is the way it will go. It moves to the start of that line, so that it never jumps. */
  function finishRoute(drawn: Point[]) {
    const thing = site.things.find((t) => t.id === routing)
    setRouting(null)
    if (!thing) return
    const { left, top, zoom } = canvasOnScreen()
    const own = placeOf(thing)
    const middle: Point = [own.left + own.width / 2, own.top + own.height / 2]
    const made = routeOf(drawn.map(([x, y]): Point => [(x - left) / zoom, (y - top) / zoom]), middle, thing.route?.pace)
    if (made) changeThing({ ...thing, route: made.route, x: thing.x + made.start[0] - middle[0], y: thing.y + made.start[1] - middle[1] })
  }

  async function reshape(found: Circled) {
    if (opening) return
    setNotice('')
    setOpenSlide(found.targets[0].slide)
    setOpening('Turning it into shapes')
    try {
      setReshaping(await beginReshaping(found, site.things))
    } catch {
      setNotice('This could not be turned into shapes.')
    }
    setOpening('')
  }

  async function finishReshape(from: Reshaping, shapes: Parameters<typeof finishReshaping>[1]) {
    try {
      const { change, saved } = await finishReshaping(from, shapes)
      update(change)
      if (!saved) setNotice('This device has no room to save that picture. It will be gone when you leave.')
      return true
    } catch {
      setNotice('This could not be saved.')
      return false
    }
  }

  function linkTo(from: LinkFrom, goesTo: string | null) {
    update((all) => setLink(all, from, goesTo))
    setLinking(null)
    setPull(null)
  }

  const written = changing && 'thing' in changing ? things.find((t) => t.id === changing.thing) : undefined
  function write(thing: Thing, part: Partial<Words>, gesture?: string) {
    if (thing.content?.type !== 'text') return
    const content = { ...thing.content, ...part }
    changeThing(refit(thing, { ...content, ...sizeOfText(content) }), gesture)
  }

  /** Gives words the room their letters need, once the font is there. */
  const fitWords = useCallback(
    (id: number, part: Partial<Words>, gesture?: string) =>
      update((all) => {
        const thing = all.things.find((t) => t.id === id)
        if (thing?.content?.type !== 'text') return all
        const content = { ...thing.content, ...part }
        const size = sizeOfText(content)
        const same = size.width === content.width && size.height === content.height
        if (same && Object.keys(part).length === 0) return all
        // A size you choose is the real one, so it replaces how far the words were stretched.
        const fitted = refit(thing, { ...content, ...size }, part.size ? 1 : thing.scale)
        return { ...all, things: all.things.map((t) => (t === thing ? fitted : t)) }
      }, gesture),
    [update],
  )
  /** Changes how words look, once the font that takes is there. */
  async function restyle(thing: Thing, part: Partial<WordStyle>) {
    if (thing.content?.type !== 'text') return
    // Tapping + a few times is one step to undo.
    const gesture = part.size ? `size ${writing.current}` : undefined
    await fontReady({ ...thing.content, ...part })
    fitWords(thing.id, part, gesture)
  }

  useEffect(() => {
    openOwnFonts()
  }, [])

  // Letters of another alphabet are a separate file, which only loads when you type the first one.
  const writtenId = written?.id
  const writtenWords = written?.content?.type === 'text' ? written.content : undefined
  useEffect(() => {
    if (writtenId === undefined || !writtenWords) return
    let current = true
    const gesture = `write ${writing.current}`
    fontReady(writtenWords).then(() => current && fitWords(writtenId, {}, gesture))
    return () => {
      current = false
    }
  }, [writtenId, writtenWords, fitWords])

  function finishStroke(points: InkPoint[]) {
    stopDrawing()
    const [x, y] = points[0]
    if (sizeOf(points.map((p) => [p[0], p[1]])) < TAP) {
      if (isBlank) {
        const under = document.elementFromPoint(...toScreen([x, y]))
        if (under?.closest('.starter .own-template')) return templateInput.current?.click()
        const template = under?.closest<HTMLElement>('.starter [data-template]')?.dataset.template
        if (template) return pickStarter(template as LayoutName | WebsiteName)
      }
      const tapped = thingAt(things, [x, y])
      // A tap chooses a thing. On the chosen thing it is a dot, such as an eye.
      if (!tapped) return tapSlide(...toScreen([x, y]))
      if (tapped.id !== chosen?.id || tapped.content || tapped.solid) return choose(tapped.id)
    }
    const added = addStroke(things, chosen?.id ?? null, points, style, settings.finish, slide.id)
    setThings(added.things)
    choose(added.id)
    setHeld(false)
    if (tour && slide.id === SLIDES.yours) drawnInTour.current = added.id
    if (!things.some((t) => t.id === added.id)) fresh.current = added.id
    if (settings.recent[0] !== settings.color) {
      const others = settings.recent.filter((c) => c !== settings.color)
      change({ recent: [settings.color, ...others].slice(0, 20) })
    }
  }

  const siteName = site.name ?? account?.name ?? 'My website'
  const brand =
    trying ? (
      // On the finished website the corner belongs to the website itself.
      <OwnBrand brand={brandOf(site, siteName)} name={siteName} first={pages[0][0].id} onGo={goTo} />
    ) : (
      // Our logo is the way home while you make it.
      <a className="brand glass" href="/" draggable={false} onClick={leaveFor}>
        <Logo alt="doodle2code, back to the home page" />
        {!saving && <span className="unsaved">Not saved</span>}
      </a>
    )
  const links = menuOf({ slides: site.slides })
  const webNav = trying && links.length > 0 && (
    <nav className="web-pages glass" aria-label="Web pages">
      {!site.hidePageButtons && links.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-current={pages.length > 1 && id === page[0].id ? 'page' : undefined}
          onClick={() => goTo(id)}
        >
          {name || 'Untitled'}
        </button>
      ))}
      {/* For you, not for visitors, just like the button to go back. */}
      <button
        type="button"
        className="page-buttons-switch"
        aria-label={site.hidePageButtons ? 'Show the page buttons' : 'Hide the page buttons'}
        onClick={() => update((all) => ({ ...all, hidePageButtons: !all.hidePageButtons }))}
      >
        {site.hidePageButtons ? <ShowIcon /> : <HideIcon />}
      </button>
    </nav>
  )

  return (
    <div style={trying && asPhone ? phoneStyle(phone, screen) : undefined} className={`studio strip-${stripOn(settings.strip, innerWidth)}${settings.spot === 'top' ? ' tools-top' : ''}${trying ? ' trying' : ''}${asPhone ? ' as-phone' : ''}${(byHand || (routing !== null && !draws)) && !trying ? ' by-hand' : ''}${drawing ? ' inking' : ''}${making ? ' making-logo' : ''}`}>
      {!trying && (
        <Wall things={site.things} slide={desk || slide.id} height={slide.height} zoom={settings.zoom} asleep={drawing} born={born} />
      )}
      <Stage
        circling={(circling || routing !== null || tool === 'reshape') && !trying && !opening}
        dotted={!circling && routing === null}
        others={byHand ? others : routing !== null ? (draws ? ['mouse'] : ['mouse', 'touch']) : circling ? [] : ['mouse']}
        onStart={startDrawing} onCircle={finishCircle}
      >
        {asPhone && <PhoneFrame phone={phone} />}
        <main ref={scroller} className="page-scroll">
          {trying ? (
            <>
              <Website key={`${shown} ${asPhone}`} slides={page} things={site.things} phone={narrow || asPhone} still={site.still} onGo={goTo} onFill={fillEmpty} />
              <MadeWith onClick={leaveFor} />
            </>
          ) : (
            <Board many={many} small={!sheet && glide.many > 2}>
              {ready.map((one) => {
                const isOpen = one === slide
                const shown = onDesk.includes(one)
                const leaving = shown ? undefined : glide.leaving.get(one.id)
                const zoom = sheet ? (narrow ? 1 : 1 / ZOOM.most) : (leaving?.zoom ?? glide.zoom) / ZOOM.most
                const blank = !sheet && !one.design && isFree(site, one.id)
                return (
                  <Activity key={one.id} mode={shown || leaving ? 'visible' : 'hidden'}>
                    <Cell
                      slide={one.id}
                      shown={shown}
                      leaving={leaving}
                      open={isOpen}
                      many={many}
                      width={zoom}
                      onOpen={() => {
                        choose(null)
                        setOpenSlide(one.id)
                      }}
                    >
                      <PageFrame
                        zoom={zoom}
                        corners={isOpen && !sheet && <Corners goal={glide.goal} onPull={glide.pullTo} onLetGo={glide.glideTo} />}
                      >
                        <Canvas
                          things={isOpen ? things : site.things.filter((t) => t.slide === one.id)}
                          style={style}
                          eraser={tool === 'eraser' && !circling ? settings.eraser / 2 : null}
                          others={others}
                          onCancel={() => setDrawing(false)}
                          onStart={startDrawing}
                          onStroke={finishStroke}
                          onErased={(left) => {
                            stopDrawing()
                            setThings(left)
                          }}
                        >
                          {(shown) => (
                            <>
                              <SlideGround
                                ground={one.ground}
                                height={one.height}
                                design={one.design}
                                backdrop={one.backdrop}
                                links={one.links}
                                words={one.words}
                                pictures={one.pictures}
                                widths={one.widths}
                                onTap={tapSlide}
                              />
                              {blank && (
                                <Starter
                                  look={siteLook}
                                  asleep={drawing}
                                  draws={draws}
                                  whole={isNew}
                                  onPick={pickStarter}
                                  onOwn={askForTemplate}
                                />
                              )}
                              {shown.map((thing) => (
                                <ThingView
                                  key={thing.id}
                                  thing={thing}
                                  chosen={thing.id === chosenId && tool === 'pencil' && !circling}
                                  drawing={thing.id === chosenId && drawing}
                                  still={byHand && !held}
                                  trying={false}
                                  onChoose={chooseThing}
                                  onChange={changeThing}
                                  onGo={goTo}
                                />
                              ))}
                            </>
                          )}
                        </Canvas>
                      </PageFrame>
                      <div className="under">
                        {isOpen ? (
                          <>
                            {!sheet && (
                              <StretchHandle
                                height={one.height}
                                onStretch={(height, gesture) => update((all) => stretchSlide(all, one.id, height), gesture)}
                              />
                            )}
                            {!sheet && <Zoom goal={glide.goal} onZoom={glide.glideTo} />}
                          </>
                        ) : (
                          <p className="slide-name">{one.name || 'Untitled'}</p>
                        )}
                      </div>
                    </Cell>
                  </Activity>
                )
              })}
            </Board>
          )}
        </main>

        {!trying && !sheet && (
            <SlideStrip
              site={site}
              current={slide.id}
              onOpen={open}
              onAdd={() => addAnd((all) => addSlide(all, slide.id))}
              edge={settings.strip}
              tools={settings.spot}
              onEdge={(edge) => dockSlides(edge)}
              designing={designing !== null}
              aside={menu !== null}
              onDesign={toggleDesigning}
              onCopy={(id) => addAnd((all) => copySlide(all, id))}
              onDelete={(id) => {
                const left = removeSlide(site, id)
                open(slideToShow(site, { ...left, things: site.things }, id))
                update(() => left)
              }}
              onMove={(id, to) => update((all) => moveSlide(all, id, to))}
              onChange={(id, part, gesture) => update((all) => changeSlide(all, id, part), gesture)}
            />
        )}
      </Stage>

      {making && (
        <header className="logo-bar glass">
          <button type="button" onClick={() => {
            setWork(making.before)
            closeSheet()
            setNotice('')
          }}>
            Cancel
          </button>
          <h1>Your logo</h1>
          <Zoom goal={closer.goal} onZoom={closer.zoomTo} label="How close you look" closer={STEPPED} />
          <button type="button" className="sheet-color" aria-label="Dark sheet" aria-pressed={making.dark} onClick={() => setMaking({ ...making, dark: !making.dark })}>
            <ContrastIcon />
          </button>
          <button type="button" className="keep-logo" disabled={keeping} onClick={() => void finishLogo(making.before)}>
            {keeping ? 'Saving…' : 'Save'}
          </button>
        </header>
      )}

      {!making && <header>
        {!asPhone && brand}

        {!trying && (
          <button
            type="button"
            className={menu || designing ? 'account open' : 'account'}
            aria-label="Your websites and account"
            aria-expanded={menu !== null}
            onClick={(event) => {
              choose(null)
              circle(false)
              setDesigning(null)
              setMenu(menu ? null : event.currentTarget.getBoundingClientRect())
            }}
          >
            {account?.initial || <PersonIcon />}
          </button>
        )}

        {asPhone && (
          <PhoneButton phone={phone} open={picking !== null} onOpen={(anchor) => setPicking(picking ? null : anchor)} />
        )}

        {trying && !narrow && (
          <button
            type="button"
            className="see-phone glass"
            aria-label="See it on a phone"
            aria-pressed={asPhone}
            onClick={() => {
              setPicking(null)
              setOnPhone(!onPhone)
            }}
          >
            <PhoneIcon />
          </button>
        )}

        {trying && (
          <button
            type="button"
            className="share glass"
            aria-label="Share"
            aria-expanded={sharing !== null}
            onClick={(event) => (sharing ? closeSharing() : setSharing(event.currentTarget.getBoundingClientRect()))}
          >
            <ShareIcon />
          </button>
        )}

        <button type="button" className="try glass" onClick={(event) => {
            closeSharing()
            setPicking(null)
            choose(null)
            circle(false)
            look(!trying, event.currentTarget.getBoundingClientRect())
          }}
        >
          {trying ? (
            draws ? 'Keep drawing' : 'Keep editing'
          ) : (
            <>
              <PlayIcon />
              <span>See website</span>
            </>
          )}
        </button>
      </header>}

      {/* On the phone they are where a visitor has them. */}
      {asPhone ? (
        <div className="phone-screen">
          {brand}
          {webNav}
        </div>
      ) : (
        webNav
      )}

      {picking && asPhone && (
        <PhonePicker
          anchor={picking}
          phone={phone}
          onPick={(name) => {
            change({ phone: name })
            setPicking(null)
          }}
          onClose={closePicking}
        />
      )}
      {sharing && !coding && <ShareCard anchor={sharing} account={account} site={site} onCode={() => setCoding(true)} onClose={closeSharing} />}
      {sharing && coding && (
        <CodeCard
          anchor={sharing}
          site={site}
          name={site.name ?? account?.name ?? 'My website'}
          onBack={() => setCoding(false)}
          onClose={closeSharing}
        />
      )}

      {!trying && (
        <>
          {menu && (
            <MenuCard
              anchor={menu}
              saving={saving}
              account={account}
              name={site.name ?? account?.name ?? 'My website'}
              onRename={(name) => update((all) => ({ ...all, name }))}
              onOpen={(id) => void switchTo(account!.onOpen(id))}
              onBringBack={bringBack}
              onEmpty={() => startOver(EMPTY_SITE)}
              onSample={() => startOver(SAMPLE_SITE)}
              inSight={hovers ? settings.inSight : undefined}
              onInSight={(inSight) => change({ inSight })}
              onClose={closeMenu}
            />
          )}
          {!sheet && !welcomed && !tour && !circling && tool !== 'reshape' && !drawing && !linking && !pull && things.length === 0 && !isBlank && (
            <p
              className={`hint at-${settings.spot}`}
              onAnimationEnd={() => setWelcomed(true)}
            >
              {draws ? 'Draw anything. It becomes your website.' : 'Tap anything to change it.'}
            </p>
          )}
          {sheet && things.length === 0 && !drawing && !changing && tool !== 'reshape' && (
            <p className="hint on-sheet">{draws ? 'Draw your logo here.' : 'Add words, a picture or shapes.'}</p>
          )}
          {tool === 'reshape' && !circling && !drawing && !reshaping && !opening && !notice && (
            <p key={String(missed)} className={`hint at-${settings.spot}`} role="status">
              {missed ? 'Nothing there. Circle a drawing, words or a picture.' : 'Circle anything to change its shape.'}
            </p>
          )}
          {opening && <div className="wait" />}
          {reshaping && (
            <Suspense>
              <Reshape
                {...reshaping}
                palette={settings}
                onPresets={(presets) => change({ presets })}
                onDone={(shapes) => finishReshape(reshaping, shapes)}
                onClose={() => setReshaping(null)}
              />
            </Suspense>
          )}
          {routing !== null && !drawing && (
            <p className={`hint at-${settings.spot}`} role="status">
              Draw the way it should go.
            </p>
          )}
          {circling && !drawing && !linking && !pull && (
            <p className={`hint at-${settings.spot}`} role="status">
              {missed
                ? 'Nothing there. Circle a drawing, words or a picture.'
                : 'Circle anything to link it.'}
            </p>
          )}
          {chosen && !drawing && (!pull || pulling) && !linking && !circling && routing === null && !changing && tool === 'pencil' && (
            <ThingMenu
              key={chosen.id}
              thing={chosen}
              places={sheet ? [] : site.slides.filter((s) => s.id !== slide.id)}
              settings={settings}
              onSettings={change}
              onChange={changeThing}
              onWrite={() => {
                const element = document.querySelector(`.canvas [data-thing="${chosen.id}"]`)!
                setChanging({ thing: chosen.id, anchor: beside(element.getBoundingClientRect(), 310) })
              }}
              things={things}
              linkName={linkName(site, chosen.goesTo)}
              away={pulling}
              onPull={sheet ? undefined : setPull}
              onLogo={sheet ? undefined : saveLogo}
              onRoute={() => {
                setNotice('')
                setRouting(chosen.id)
              }}
              onDelete={() => removeThing(chosen.id)}
            />
          )}
          <Palette
            draws={draws}
            onDraws={(on) => {
              circle(false)
              setTool('pencil')
              change({ draws: on })
            }}
            onWords={addWords}
            onPicture={() => askForPicture(null)}
            onShapes={setShaping}
            onLogo={sheet ? undefined : (anchor) => {
              circle(false)
              setBranding(anchor)
            }}
            tool={tool}
            settings={settings}
            tucked={drawing || pull !== null}
            circling={circling}
            onCircling={circle}
            canUndo={work.past.length > 0}
            canRedo={work.future.length > 0}
            onTool={(next) => {
              circle(false)
              setTool(next)
              if (next === 'reshape') choose(null)
            }}
            onChange={(part) => {
              change(part)
              if (part.spot) change({ ...makeRoom(part.spot, stripOn(settings.strip, innerWidth), 'tools'), pushedFrom: null })
            }}
            onAdd={(anchor) => {
              circle(false)
              setAdding(anchor)
            }}
            onUndo={() => step(undo)}
            onRedo={() => step(redo)}
            onMoreColors={setColorAnchor}
          />
          {pull && (
            <LinkLayer
              pull={pull}
              site={site}
              current={slide.id}
              goesTo={linkOf(site, pull.from)}
              onLink={(place) => linkTo(pull.from, place)}
              onWeb={() => {
                setLinking({ from: pull.from, anchor: anchorFor(pull.from), typing: true })
                setPull(null)
              }}
              onLinkNew={() => {
                update((all) => {
                  const added = addSlide(all, undefined, true)
                  return setLink(added.site, pull.from, added.id)
                })
                setPull(null)
              }}
              onClose={closePull}
            />
          )}
          {linking && (
            <LinkCard
              name={describe(site, linking.from)}
              anchor={linking.anchor}
              typing={linking.typing}
              goesTo={linkOf(site, linking.from)}
              goesToName={linkName(site, linkOf(site, linking.from))}
              onLink={(goesTo) => linkTo(linking.from, goesTo)}
              onPage={() => {
                const { left, width, top } = linking.anchor
                setPull({ from: linking.from, x: left + width / 2, y: top, pointerId: null })
                setLinking(null)
              }}
              onClose={closeLinking}
            />
          )}
          {shaping && (
            <ShapesCard
              forLogo={sheet !== null}
              anchor={shaping}
              beside={isUpright(settings.spot)}
              colors={[...(slide.design ? [paletteOf(slide.design).main] : []), settings.color]}
              palette={settings}
              onPresets={(presets) => change({ presets })}
              onPick={addShape}
              onClose={closeShaping}
            />
          )}
          {designing && (
            <TemplatesCard
              whole={isNew}
              onWhole={pickWebsite}
              design={slide.design}
              look={siteLook}
              strip={settings.strip}
              ownBackground={slide.ground === 'empty'}
              fills={designing.fills !== null}
              ink={settings}
              onPresets={(presets) => change({ presets })}
              onPick={pickTemplate}
              own={yours}
              onOwn={askForTemplate}
              onReuse={(one) =>
                putTemplates([{ file: one.slide.backdrop!, width: PAGE_WIDTH, height: one.slide.height, things: one.things }])
              }
              onColors={(look) => changeLook(look, 'palette')}
              onLetters={(look) => void styleReady(look).then(() => changeLook(look, 'style'))}
              onDesign={changeDesign}
              still={site.still === true}
              onStill={(still) => update((all) => ({ ...all, still: still || undefined }))}
              onClose={closeDesigning}
            />
          )}
          {adding && (
            <Popover title="Add" beside={isUpright(settings.spot)} anchor={adding} width={250} onClose={closeAdding}>
              <div className="menu-rows">
                <button type="button" className="menu-row" onClick={() => askForPicture(null)}>
                  <PictureIcon />
                  Picture
                </button>
                <button type="button" className="menu-row" onClick={() => addWords()}>
                  <WordsIcon />
                  Words
                </button>
                <button
                  type="button"
                  className="menu-row"
                  onClick={() => {
                    setShaping(adding)
                    setAdding(null)
                  }}
                >
                  <ButtonIcon />
                  Button or shape
                </button>
              </div>
            </Popover>
          )}
          {branding && (
            <LogoCard
              place={{ anchor: branding, beside: isUpright(settings.spot) }}
              websites={logosOf(site, account)}
              onChange={changeLogo}
              brand={brandOf(site, siteName)}
              logoText={site.logoText}
              onText={(logoText) => update((all) => ({ ...all, logoText }), 'logo text')}
              palette={settings}
              onPresets={(presets) => change({ presets })}
              onEdit={(id, fresh) => void editLogo(id, fresh)}
              onClose={closeBranding}
            />
          )}
          {changing && 'thing' in changing && written?.content?.type === 'text' && (
            <WordsCard
              spot={settings.spot}
              strip={settings.strip}
              title="Words"
              anchor={changing.anchor}
              words={written.content.text}
              text={written.content}
              palette={settings}
              onPresets={(presets) => change({ presets })}
              onWords={(text) => write(written, { text }, `write ${writing.current}`)}
              scale={written.scale}
              onStyle={(part) => restyle(written, part)}
              onColor={(color) => write(written, { color }, `color ${writing.current}`)}
              onDelete={() => {
                removeThing(written.id)
                setChanging(null)
              }}
              onClose={closeChanging}
            />
          )}
          {changing && 'part' in changing && changing.kind === 'words' && (
            <WordsCard
              spot={settings.spot}
              strip={settings.strip}
              title={changing.name}
              anchor={changing.anchor}
              words={slide.words?.[changing.part] ?? changing.words}
              onLink={draws ? undefined : () => linkPart(changing.part)}
              onWords={(words) => changePart('words', changing.part, words, `words ${slide.id} ${changing.part}`)}
              onOriginal={
                slide.words?.[changing.part] === undefined
                  ? undefined
                  : () => {
                      changePart('words', changing.part, undefined)
                      setChanging(null)
                    }
              }
              onDelete={() => {
                changePart('words', changing.part, '')
                setChanging(null)
              }}
              onClose={closeChanging}
            />
          )}
          {changing && 'part' in changing && changing.kind !== 'words' && (
            <Popover title={changing.kind === 'art' ? changing.name : 'Picture'} anchor={changing.anchor} width={250} onClose={closeChanging}>
              <div className="menu-rows">
                {!draws && (
                  <button type="button" className="menu-row" onClick={() => linkPart(changing.part)}>
                    <LinkArrowIcon />
                    Link to…
                  </button>
                )}
                {changing.kind === 'picture' && (
                  <button type="button" className="menu-row" onClick={() => askForPicture(changing.part)}>
                    Use your own picture
                  </button>
                )}
                {slide.pictures?.[changing.part] !== undefined && (
                  <button
                    type="button"
                    className="menu-row"
                    onClick={() => {
                      changePart('pictures', changing.part, undefined)
                      setChanging(null)
                    }}
                  >
                    {changing.kind === 'art' ? 'Back to words' : 'Put back the original'}
                  </button>
                )}
                {changing.kind === 'picture' && slide.pictures?.[changing.part] !== '' && (
                  <button
                    type="button"
                    className="menu-row danger-row"
                    onClick={() => {
                      changePart('pictures', changing.part, '')
                      setChanging(null)
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </Popover>
          )}
          {opening && (
            <p className={`hint busy at-${settings.spot}`} role="status">
              {opening}…
            </p>
          )}
          {notice && !opening && (
            <p className={`hint at-${settings.spot}`} role="alert" onAnimationEnd={() => setNotice('')}>
              {notice}
            </p>
          )}
          <input
            ref={pictureInput}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = '' // so that you can pick the same one again
              if (file) takePicture(file)
            }}
          />
          <input
            ref={templateInput}
            className="template-input"
            type="file"
            accept={TEMPLATE_FILES}
            multiple
            hidden
            onChange={(event) => {
              const files = [...(event.target.files ?? [])]
              event.target.value = ''
              if (files.length > 0) void takeTemplates(files)
            }}
          />
          {colorAnchor && (
            <ColorPicker
              title="Ink"
              beside={isUpright(settings.spot)}
              anchor={colorAnchor}
              color={settings.color}
              presets={settings.presets}
              recent={settings.recent}
              onPick={(color) => change({ color })}
              onPresets={(presets) => change({ presets })}
              onClose={() => setColorAnchor(null)}
            />
          )}
        </>
      )}
      {tour && (
        <Tour
          about={{ hand: tablet ? 'pencil' : narrow ? 'finger' : 'mouse', narrow, hovers: matchMedia('(hover: hover)').matches }}
          from={tour.from}
          stage={stage}
          changes={work.present}
          onEnd={tour.onEnd}
        />
      )}
    </div>
  )
}

/** What you are changing: words you added, or a part that was already on the slide. */
type Changing = { anchor: DOMRect } & (
  | { thing: number }
  | { part: string; kind: 'words' | 'picture' | 'art'; name: string; words: string }
)

/** The words or picture of the sample under a spot on the screen, or else the nearest one. */
function changeableAt(x: number, y: number) {
  const reach = Math.min(24, 6 / canvasOnScreen().zoom) // px; words on a small slide are hard to hit
  let nearest: { part: HTMLElement; away: number } | undefined
  for (const part of document.querySelectorAll<HTMLElement>('.cell.open .canvas [data-change]')) {
    const { left, right, top, bottom } = onScreen(part)
    const away = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom))
    if (away <= Math.min(reach, nearest?.away ?? reach)) nearest = { part, away }
  }
  return nearest?.part
}

function canvasOnScreen() {
  const canvas = document.querySelector<HTMLElement>('.cell.open .canvas')!
  const { left, top, width } = canvas.getBoundingClientRect()
  return { left, top, zoom: width / canvas.offsetWidth }
}

/** From a spot on the slide to a spot on the screen. */
function toScreen([x, y]: Point): Point {
  const { left, top, zoom } = canvasOnScreen()
  return [left + x * zoom, top + y * zoom]
}

/** The middle of the part of the slide that you see now. */
function middleOfView(slideHeight: number): Point {
  const { top, zoom } = canvasOnScreen()
  if (isNarrow()) {
    // Here a slide is often shorter than the screen.
    const [from, to] = [Math.max(0, -top / zoom), Math.min(slideHeight, (innerHeight - top) / zoom)]
    return [512, (from + to) / 2]
  }
  const y = (innerHeight / 2 - top) / zoom
  return [512, Math.max(80, Math.min(y, slideHeight - 80))]
}

/** Whether a spot on the slide is on the screen, with some room to the bar at the top and the tools. */
function inSight(spot: Point) {
  const [, y] = toScreen(spot)
  return y > 140 && y < innerHeight - 190
}

type Words = Extract<Content, { type: 'text' }>

/** While you pick a template: the slide it goes on, or null for a new one, and one name for the step to undo. */
type Designing = { fills: string | null; step: string }

type Linking = { from: LinkFrom; anchor: DOMRect; typing: boolean }

function describe(site: Site, from: LinkFrom): string {
  if (!('thing' in from)) return from.name
  const thing = site.things.find((t) => t.id === from.thing)
  if (!thing) return 'Link'
  if (thing.content) return thing.content.type === 'picture' ? 'Picture' : 'Words'
  const kind = kindOf(thing)
  return kind === 'button' && thing.words ? thing.words : kindName(thing, kind)
}

/** Where something is on screen. Text counts as wide as its words, not as its whole line. */
function onScreen(element: Element): DOMRect {
  if (element.firstElementChild || element instanceof HTMLElement && element.dataset.empty) return element.getBoundingClientRect()
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect()
}

/** Whether a picture hides (at least the middle of) something. */
function isUnder(box: DOMRect, picture: DOMRect) {
  const [x, y] = [box.left + box.width / 2, box.top + box.height / 2]
  return x > picture.left && x < picture.right && y > picture.top && y < picture.bottom
}

/** Everything you can circle, and where it is on the screen. What lies on top comes last. Slides made ahead are in no cell. */
function whatYouSee(): { from: LinkFrom; box: DOMRect }[] {
  const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)]
  const inFront = all('.cell .canvas .thing-icon:has(.photo)').map((e) => e.getBoundingClientRect())
  return [
    ...all('.cell .canvas [data-part]')
      .map((e) => ({
        from: { slide: e.closest<HTMLElement>('.cell')!.dataset.slide!, part: e.dataset.part!, name: e.dataset.name! },
        box: onScreen(e),
      }))
      .filter(({ box }) => !inFront.some((picture) => isUnder(box, picture))),
    ...all('.cell .canvas [data-thing]').map((e) => ({
      from: { thing: Number(e.dataset.thing) },
      box: e.getBoundingClientRect(),
    })),
  ]
}

const CARD = 330 // px of height that the link card needs

/** Points the link card at a thing or, when that is too big to sit next to, at its middle. */
function anchorFor(from: LinkFrom): DOMRect {
  const element = document.querySelector(
    'thing' in from ? `.canvas [data-thing="${from.thing}"]` : `[data-slide="${from.slide}"] [data-part="${from.part}"]`,
  )
  if (!element) return new DOMRect(innerWidth / 2, innerHeight / 3, 0, 0)
  return beside(onScreen(element))
}

/** Something this big has no room next to it, so point at its middle instead. */
function beside(box: DOMRect, need = CARD): DOMRect {
  const fits = box.top > innerHeight / 2 ? box.top > need : innerHeight - box.bottom > need
  if (fits) return box
  const middle = Math.max(80, Math.min(box.top + box.height / 2, innerHeight - 80))
  return new DOMRect(box.left + box.width / 2, middle, 0, 0)
}

/** Scrolls to a slide on the desk, unless you already see all of it, or as much as fits. */
function comeInSight(view: HTMLElement, cell: Element) {
  const { top, bottom } = cell.getBoundingClientRect()
  const [from, to] = [parseFloat(getComputedStyle(view).paddingTop), innerHeight - 110] // clear of the tools
  const by = top < from || bottom - top > to - from ? top - from : Math.max(0, bottom - to)
  if (Math.abs(by) > 1) view.scrollBy({ top: by, behavior: 'smooth' })
}

/** Every website you have, with its logo. The one on screen first. */
function logosOf(site: Site, account: AccountView | null): Branded[] {
  const rows = account?.rows ?? []
  const open = { id: account?.open ?? HERE, name: site.name ?? account?.name ?? 'My website', isOpen: true, logo: site.logo }
  return [open, ...rows.filter(({ id }) => id !== open.id).map(({ id, name, logo }) => ({ id, name, logo, isOpen: false }))]
}
