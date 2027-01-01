import { Fragment, useEffect, useRef, useState, type PointerEvent } from 'react'
import { SHAPES } from '../mosaic/shapes'
import { Popover, Segments } from '../draw/Popover'
import { carriedStrip, isPhone, isUpright, phoneStrip, stripAt, stripLength, stripOn, stripPlace, type Edge, type Spot } from './dock'
import { ChevronIcon, TemplateIcon } from './icons'
import { MOST_SLIDES, type Site, type Slide, webPages } from './site'
import { SlidePicture } from './SlidePicture'
import { useCarry } from './useCarry'
import { useScreen } from './useScreen'

type Props = {
  site: Site
  current: string
  onOpen: (id: string) => void
  onAdd: () => void
  edge: Edge // the side of the screen it lies along
  tools: Spot // where the tools are, to stay clear of them
  onEdge: (edge: Edge) => void
  designing: boolean
  aside: boolean // another card is open; one tap goes from there to Design
  onDesign: () => void // opens templates, colors and background, or closes them
  onCopy: (id: string) => void
  onDelete: (id: string) => void
  onMove: (id: string, to: number) => void
  onChange: (id: string, change: Partial<Slide>, gesture?: string) => void
}

const HOLD = 280 // ms to hold a picture before it comes loose; sooner than that, you scroll
const SLOP = 6
const DESIGN = 48 // px it takes at the end of the row on a phone
const ACROSS = 10 // px away from the row, and it is not a scroll
const KEEPS_OUT = '.strip-mover, .popover, .popover-backdrop, .tour'
const JOINS = { joined: 'Joined', starts: 'New web page' }

const NEXT: Record<Edge, Edge> = { top: 'right', right: 'bottom', bottom: 'left', left: 'top' }

type Lift = { id: string; from: number; to: number; shift: number }

/**
 * Your slides, in order. Tap one to open it, and tap it again for more. Hold and drag to
 * move it. The mark between two slides says whether they join into one long page.
 *
 * The row itself floats, like the tools: pull it away by its grip, or by a slide, and it lies
 * down along another side of the screen. On a phone held upright it is small, until you tap it.
 */
export function SlideStrip(props: Props) {
  const { site, current, tools, designing, aside, onMove, onChange, onEdge } = props
  const { slides } = site
  const strip = useRef<HTMLDivElement>(null)
  const hold = useRef<{ timer: number; at: number; middles: number[] } | null>(null)
  const loose = useRef<Lift | null>(null)
  const justDropped = useRef(false)
  const [lift, setLift] = useState<Lift | null>(null)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const slide = slides.find((s) => s.id === current)

  const screen = useScreen()
  const phone = isPhone(screen.width)
  const [isOut, setOut] = useState(false) // on a phone
  const folded = phone && !isOut
  const edge = stripOn(props.edge, screen.width)
  const upright = isUpright(edge)
  const canAdd = slides.length < MOST_SLIDES
  const placeOn = (side: Edge) =>
    phone
      ? phoneStrip(screen.width, isOut)
      : stripPlace(side, stripLength(slides.length, isUpright(side), canAdd), tools, screen)
  const { width, height } = placeOn(edge)
  const fits = !phone && (upright ? height : width) >= stripLength(slides.length, upright, canAdd)
  const { mover, opening, carriedTo, isCarrying, letGo, events } = useCarry<Edge>({
    restAt: (carried) => {
      const { x, y } = placeOn(carried ?? edge)
      return [x, y]
    },
    spotAt: (x, y) => stripAt(x, y, screen),
    onLand: onEdge,
    onPickUp: () => {
      clearTimeout(hold.current?.timer)
      hold.current = null
    },
    // Along the row you scroll through your slides, or put them in another order.
    picksUp: (dx, dy, from, byMouse) => {
      if (loose.current || phone) return false
      if (fits || byMouse || !from.closest('.slide-row')) return true
      const [across, along] = upright ? [dx, dy] : [dy, dx]
      return Math.abs(across) > ACROSS && Math.abs(across) > Math.abs(along)
    },
  })
  const shown = carriedTo ?? edge
  const isUp = useRef(upright)
  useEffect(() => {
    isUp.current = upright
  }, [upright])

  // Once you chose, or did something else, it makes room again.
  useEffect(() => {
    if (!isOut) return
    const foldOnTap = ({ target }: Event) =>
      target instanceof Element && !target.closest(KEEPS_OUT) && setOut(false)
    const foldOnEscape = (event: KeyboardEvent) =>
      event.key === 'Escape' && !document.querySelector('.popover') && setOut(false) // a menu closes first
    const foldOnScroll = ({ target }: Event) =>
      target instanceof Element && target.matches('.page-scroll') && setOut(false)
    const fold = () => setOut(false) // you turned the phone
    document.addEventListener('pointerdown', foldOnTap, { capture: true })
    document.addEventListener('scroll', foldOnScroll, { capture: true, passive: true })
    addEventListener('keydown', foldOnEscape)
    addEventListener('resize', fold)
    return () => {
      document.removeEventListener('pointerdown', foldOnTap, { capture: true })
      document.removeEventListener('scroll', foldOnScroll, { capture: true })
      removeEventListener('resize', fold)
      removeEventListener('keydown', foldOnEscape)
    }
  }, [isOut])
  const onOpen = (id: string) => {
    setOut(false)
    props.onOpen(id)
  }
  const onAdd = () => {
    setOut(false)
    props.onAdd()
  }
  const onDesign = () => {
    setOut(false)
    props.onDesign()
  }

  function show(next: Lift | null) {
    loose.current = next
    setLift(next)
  }

  // Brings the open slide to the middle of the row. Only the row may scroll, and nothing around it.
  useEffect(() => {
    const row = strip.current!
    const tile = row.querySelector<HTMLElement>('[aria-current]')
    if (!tile) return
    row.scrollTo({
      left: tile.offsetLeft + (tile.offsetWidth - row.clientWidth) / 2,
      top: tile.offsetTop + (tile.offsetHeight - row.clientHeight) / 2,
      behavior: 'smooth',
    })
  }, [current, slides.length, edge])

  // Once a picture is loose, the strip must not scroll under it. React cannot stop a scroll
  // from its own touch events, so listen here directly.
  useEffect(() => {
    const element = strip.current
    const keepStill = (event: TouchEvent) => (loose.current || isCarrying()) && event.preventDefault()
    element?.addEventListener('touchmove', keepStill, { passive: false })
    return () => {
      element?.removeEventListener('touchmove', keepStill)
      clearTimeout(hold.current?.timer)
    }
    // oxlint-disable-next-line react/exhaustive-deps -- it only looks at refs
  }, [])

  function press(event: PointerEvent<HTMLButtonElement>, id: string, from: number) {
    justDropped.current = false
    const { currentTarget: button, pointerId } = event
    const middles = [...strip.current!.querySelectorAll('.slide-tile')].map((tile) => {
      const box = tile.getBoundingClientRect()
      return upright ? box.top + box.height / 2 : box.left + box.width / 2
    })
    const timer = window.setTimeout(() => {
      letGo() // it is this slide you are moving, not all of them
      button.setPointerCapture(pointerId)
      show({ id, from, to: from, shift: 0 })
    }, HOLD)
    hold.current = { timer, at: upright ? event.clientY : event.clientX, middles }
  }

  function drag(event: PointerEvent) {
    if (!hold.current) return
    const { at, timer, middles } = hold.current
    const shift = (upright ? event.clientY : event.clientX) - at
    if (!loose.current) {
      if (Math.abs(shift) > SLOP) clearTimeout(timer)
      return
    }
    const { id, from } = loose.current
    const middle = middles[from] + shift
    // Its new place: how many of the others come before it.
    const to = middles.filter((m, i) => i !== from && m < middle).length
    show({ id, from, to, shift })
  }

  function drop(event: PointerEvent) {
    clearTimeout(hold.current?.timer)
    hold.current = null
    const dropped = loose.current
    if (!dropped) return
    show(null)
    justDropped.current = Math.abs(dropped.shift) > SLOP
    if (event.type === 'pointerup' && dropped.to !== dropped.from) onMove(dropped.id, dropped.to)
  }

  function tap(id: string, button: HTMLButtonElement) {
    if (justDropped.current) return
    if (id === current) setAnchor(button.getBoundingClientRect())
    else onOpen(id)
  }

  /** The others step aside to show where it will land. */
  function shiftOf(index: number) {
    if (!lift) return undefined
    let by = 0
    if (index === lift.from) by = lift.shift
    else if (index > lift.from && index <= lift.to) by = upright ? -58 : -90
    else if (index < lift.from && index >= lift.to) by = upright ? 58 : 90
    return by ? (upright ? `0 ${by}px` : `${by}px`) : undefined
  }

  const design = (
    <button type="button" className="slide-design" aria-expanded={designing} onClick={onDesign}>
      <TemplateIcon />
      <span>Design</span>
    </button>
  )

  return (
    <>
      <div ref={mover} className={`strip-mover at-${shown}${designing || aside ? ' open' : ''}${isOut ? ' out' : ''}`} style={opening}>
      <nav
        className={`slides glass${isUpright(shown) ? ' upright' : ''}${fits ? ' fits' : ''}${phone ? ' phone' : ''}${folded ? ' folded' : ''}${carriedTo ? ' carried' : ''}`}
        aria-label="Slides"
        style={carriedTo ? carriedStrip(carriedTo) : { width, height }}
        {...events}
      >
        <div className="strip-held" aria-hidden="true">
          {carriedTo && slide && (
            <span className="slide-tile" aria-current="true">
              <SlidePicture slide={slide} things={site.things} />
            </span>
          )}
        </div>
        {phone && slide && (
          <button
            type="button"
            className="folded-now"
            aria-expanded={isOut}
            aria-label={`Slide ${slides.indexOf(slide) + 1} of ${slides.length}. All your slides`}
            inert={isOut}
            onClick={() => setOut(true)}
          >
            <span className="slide-tile" aria-hidden="true">
              <SlidePicture slide={slide} things={site.things} />
            </span>
            {slides.indexOf(slide) + 1}/{slides.length}
            <ChevronIcon />
          </button>
        )}
        <div
          className="strip-parts"
          style={phone ? { width: phoneStrip(screen.width, true).width - DESIGN } : { width, height }}
          inert={carriedTo !== null || folded}
        >
        {phone ? (
          <button type="button" className="fold-slides" aria-label="Make your slides small" onClick={() => setOut(false)}>
            <ChevronIcon />
          </button>
        ) : (
          <button
            type="button"
            className="strip-grip"
            aria-label="Move your slides to another side of the screen"
            // With a finger you pull it. This is for a keyboard or VoiceOver.
            onClick={(event) => event.detail === 0 && onEdge(NEXT[edge])}
          />
        )}
        <div ref={strip} className={lift ? 'slide-row lifting' : 'slide-row'}>
          {slides.map((s, i) => (
            <Fragment key={s.id}>
              {i > 0 && (
                <button
                  type="button"
                  className={s.starts ? 'join apart' : 'join'}
                  aria-label={
                    s.starts
                      ? `${s.name} is a new web page. Join it to the slide before`
                      : `${s.name} is joined to the slide before. Make it a new web page`
                  }
                  onClick={() => onChange(s.id, { starts: !s.starts })}
                >
                  <span />
                </button>
              )}
              <button
                type="button"
                className={lift?.id === s.id ? 'slide-tile lifted' : 'slide-tile'}
                aria-label={`${i + 1}. ${s.name || 'Untitled'}`}
                aria-current={s.id === current ? 'true' : undefined}
                style={{ translate: shiftOf(i) }}
                onPointerDown={(event) => press(event, s.id, i)}
                onPointerMove={drag}
                onPointerUp={drop}
                onPointerCancel={drop}
                onClick={(event) => tap(s.id, event.currentTarget)}
              >
                <SlidePicture slide={s} things={site.things} />
              </button>
            </Fragment>
          ))}
        </div>
        {canAdd && (
          <button type="button" className="slide-add" aria-label="Add a slide" onClick={onAdd}>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <path d={SHAPES.flower} />
              <path className="plus" d="M50 34v32M34 50h32" />
            </svg>
          </button>
        )}
        {!phone && design}
        </div>
        {phone && design}
      </nav>
      </div>

      {anchor && slide && (
        <SlideMenu {...props} slide={slide} anchor={anchor} beside={upright} onClose={() => setAnchor(null)} />
      )}
    </>
  )
}

type MenuProps = Props & { slide: Slide; anchor: DOMRect; beside: boolean; onClose: () => void }

function SlideMenu({ slide, anchor, beside, onClose, ...props }: MenuProps) {
  const { slides } = props.site
  const at = slides.indexOf(slide)
  const row = (label: string, act: () => void, disabled = false, className = 'menu-row') => (
    <button
      type="button"
      className={className}
      disabled={disabled}
      onClick={() => {
        onClose()
        act()
      }}
    >
      {label}
    </button>
  )
  return (
    <Popover title={`Slide ${at + 1}`} anchor={anchor} beside={beside} width={290} onClose={onClose}>
      <label className="field">
        Name
        <input
          value={slide.name}
          maxLength={24}
          onChange={(event) =>
            props.onChange(slide.id, { name: event.target.value }, `name ${slide.id}`)
          }
        />
      </label>
      {at > 0 && (
        <>
          <Segments
            label="How it follows the slide before"
            options={JOINS}
            value={slide.starts ? 'starts' : 'joined'}
            onChange={(value) => props.onChange(slide.id, { starts: value === 'starts' })}
          />
          <p className="note">
            {slide.starts
              ? 'Visitors get here through a link.'
              : 'Visitors scroll here from the slide before.'}
          </p>
        </>
      )}
      {webPages(slides).length === 1 && at > 0 && (
        <button
          type="button"
          className="menu-row"
          role="switch"
          aria-checked={Boolean(slide.menu)}
          onClick={() => props.onChange(slide.id, { menu: slide.menu ? undefined : true })}
        >
          Button at the top
          <span className="switch" />
        </button>
      )}
      {at < slides.length - 1 && !slides[at + 1].starts && (
        <button
          type="button"
          className="menu-row"
          role="switch"
          aria-checked={Boolean(slide.stays)}
          onClick={() => props.onChange(slide.id, { stays: slide.stays ? undefined : true })}
        >
          Next slide slides over it
          <span className="switch" />
        </button>
      )}
      {!slide.backdrop && (
        <button
          type="button"
          className="menu-row"
          role="switch"
          aria-checked={!slide.asDrawn}
          onClick={() => props.onChange(slide.id, { asDrawn: slide.asDrawn ? undefined : true })}
        >
          Rearrange on phones
          <span className="switch" />
        </button>
      )}
      <div className="menu-rows">
        {row('Move earlier', () => props.onMove(slide.id, at - 1), at === 0)}
        {row('Move later', () => props.onMove(slide.id, at + 1), at === slides.length - 1)}
        {row('Copy slide', () => props.onCopy(slide.id), slides.length >= MOST_SLIDES)}
        {row(
          'Delete slide',
          () => props.onDelete(slide.id),
          slides.length === 1,
          'menu-row danger-row',
        )}
      </div>
    </Popover>
  )
}
