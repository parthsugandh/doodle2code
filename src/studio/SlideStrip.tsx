import { Fragment, useEffect, useRef, useState, type PointerEvent } from 'react'
import { SHAPES } from '../mosaic/shapes'
import { Popover, Segments } from '../draw/Popover'
import { MOST_SLIDES, type Site, type Slide } from './site'
import { SlidePicture } from './SlidePicture'

type Props = {
  site: Site
  current: string
  onOpen: (id: string) => void
  onAdd: () => void
  onDesign: () => void // templates, colors and background
  onCopy: (id: string) => void
  onDelete: (id: string) => void
  onMove: (id: string, to: number) => void
  onChange: (id: string, change: Partial<Slide>, gesture?: string) => void
}

const HOLD = 280 // ms to hold a picture before it comes loose; sooner than that, you scroll
const SLOP = 6
const JOINS = { joined: 'Joined', starts: 'New web page' }

type Lift = { id: string; from: number; to: number; shift: number }

/**
 * Your slides, in order. Tap one to open it, and tap it again for more. Hold and drag to
 * move it. The mark between two slides says whether they join into one long page.
 */
export function SlideStrip(props: Props) {
  const { site, current, onOpen, onAdd, onMove, onChange } = props
  const { slides } = site
  const strip = useRef<HTMLDivElement>(null)
  const hold = useRef<{ timer: number; x: number; middles: number[] } | null>(null)
  const loose = useRef<Lift | null>(null)
  const justDropped = useRef(false)
  const [lift, setLift] = useState<Lift | null>(null)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const slide = slides.find((s) => s.id === current)

  function show(next: Lift | null) {
    loose.current = next
    setLift(next)
  }

  useEffect(() => {
    strip.current
      ?.querySelector('[aria-current]')
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
  }, [current, slides.length])

  // Once a picture is loose, the strip must not scroll under it. React cannot stop a scroll
  // from its own touch events, so listen here directly.
  useEffect(() => {
    const element = strip.current
    const keepStill = (event: TouchEvent) => loose.current && event.preventDefault()
    element?.addEventListener('touchmove', keepStill, { passive: false })
    return () => {
      element?.removeEventListener('touchmove', keepStill)
      clearTimeout(hold.current?.timer)
    }
  }, [])

  function press(event: PointerEvent<HTMLButtonElement>, id: string, from: number) {
    justDropped.current = false
    const { currentTarget: button, pointerId, clientX: x } = event
    const middles = [...strip.current!.querySelectorAll('.slide-tile')].map((tile) => {
      const box = tile.getBoundingClientRect()
      return box.left + box.width / 2
    })
    const timer = window.setTimeout(() => {
      button.setPointerCapture(pointerId)
      show({ id, from, to: from, shift: 0 })
    }, HOLD)
    hold.current = { timer, x, middles }
  }

  function drag(event: PointerEvent) {
    if (!hold.current) return
    const { x, timer, middles } = hold.current
    const shift = event.clientX - x
    if (!loose.current) {
      if (Math.abs(shift) > SLOP) clearTimeout(timer)
      return
    }
    const { id, from } = loose.current
    const middle = middles[from] + shift
    // Its new place: how many of the others are to the left of it.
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
    if (index === lift.from) return `${lift.shift}px`
    if (index > lift.from && index <= lift.to) return '-90px'
    if (index < lift.from && index >= lift.to) return '90px'
    return undefined
  }

  return (
    <>
      <nav className="slides glass" aria-label="Slides">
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
        {slides.length < MOST_SLIDES && (
          <button type="button" className="slide-add" aria-label="Add a slide" onClick={onAdd}>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <path d={SHAPES.flower} />
              <path className="plus" d="M50 34v32M34 50h32" />
            </svg>
          </button>
        )}
      </nav>

      {anchor && slide && (
        <SlideMenu {...props} slide={slide} anchor={anchor} onClose={() => setAnchor(null)} />
      )}
    </>
  )
}

type MenuProps = Props & { slide: Slide; anchor: DOMRect; onClose: () => void }

function SlideMenu({ slide, anchor, onClose, ...props }: MenuProps) {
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
    <Popover title={`Slide ${at + 1}`} anchor={anchor} width={290} onClose={onClose}>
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
      <div className="menu-rows">
        {row('Template and colors', props.onDesign)}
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
