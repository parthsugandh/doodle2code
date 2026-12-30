import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ColorPicker } from '../draw/ColorPicker'
import { Popover, Segments } from '../draw/Popover'
import type { Edge } from './dock'
import {
  ARTS,
  paletteOf,
  PALETTES,
  styleOf,
  STYLES,
  type AnyPalette,
  type ArtName,
  type Design,
  type Look,
  type PaletteName,
  type StyleName,
} from './designs'
import { fontStyle } from './fonts'
import { useOwnFonts } from './ownFonts'
import { useAddFont } from './useAddFont'
import { ChevronIcon, PlusIcon } from './icons'
import { Shown } from './LogoCard'
import { sizeOfText, startAtChosen } from './measure'
import { nameOf, threeOf, type Three } from './ownColors'
import { SLIDE_HEIGHT, type Slide } from './site'
import { SlidePicture } from './SlidePicture'
import { LAYOUT_NAMES, LAYOUTS, makeLayout, styleReady, type LayoutName } from './templates'
import type { OwnLogo } from './ownLogo'
import type { Thing } from './things'

const NO_THINGS: Thing[] = []

type Own = { slide: Slide; things: Thing[] }

type PicturesProps = {
  look: Look | null // null: every template in its own colors and letters
  onPick: (layout: LayoutName) => void
  onOwn: () => void // brings a template of your own
  own?: Own[] // the ones you brought before
  onReuse?: (own: Own) => void
}

const slideWith = (design: Design): Slide => ({
  id: 'template',
  name: '',
  ground: 'empty',
  height: SLIDE_HEIGHT,
  starts: true,
  design,
})

/** Every template, as a small picture of the slide you get. */
function TemplatePictures({ look, onPick, onOwn, own = [], onReuse }: PicturesProps) {
  const [made, setMade] = useState<{ name: LayoutName; slide: Slide; things: Thing[] }[]>([])

  useEffect(() => {
    let current = true
    const looks = LAYOUT_NAMES.map((name) => look ?? LAYOUTS[name].look)
    // Letters can only be measured once they are there.
    Promise.all(looks.map(styleReady)).then(() => {
      if (!current) return
      setMade(
        LAYOUT_NAMES.map((name, i) => ({
          name,
          slide: slideWith({ ...looks[i], art: LAYOUTS[name].art }),
          things: makeLayout(name, looks[i], 'template', sizeOfText),
        })),
      )
    })
    return () => {
      current = false
    }
  }, [look])

  return (
    <div className="templates">
      <button type="button" className="own-template" onClick={onOwn}>
        <PlusIcon />
        <span>
          Your own template
          <small>PDF, PowerPoint or picture</small>
        </span>
      </button>
      {own.map((one, i) => (
        <button key={one.slide.backdrop} type="button" onClick={() => onReuse?.(one)}>
          <span className="template-picture">
            <SlidePicture slide={one.slide} things={one.things} />
          </span>
          Yours{own.length > 1 && ` ${i + 1}`}
        </button>
      ))}
      {LAYOUT_NAMES.map((name) => {
        const picture = made.find((m) => m.name === name)
        return (
          <button key={name} type="button" data-template={name} disabled={!picture} onClick={() => onPick(name)}>
            <span className="template-picture">
              {picture && <SlidePicture slide={picture.slide} things={picture.things} />}
            </span>
            {LAYOUTS[name].name}
          </button>
        )
      })}
    </div>
  )
}

type StarterProps = PicturesProps & {
  asleep: boolean // the Pencil is busy; then it gets out of the way
  draws: boolean
}

/** On an empty slide: something to begin with, so that you never face a blank page. */
export function Starter({ asleep, draws, ...pictures }: StarterProps) {
  return (
    <section className={asleep ? 'starter asleep' : 'starter'} aria-label="Templates">
      <h2>Start with a template</h2>
      <p>{draws ? 'Or draw right over this. It goes away.' : 'Or begin from nothing with the tools below.'}</p>
      <TemplatePictures {...pictures} />
    </section>
  )
}

type CardProps = {
  design: Design | undefined // of the slide you are on
  look: Look | null // what the website uses already
  strip: Edge // where your slides lie, to stay clear of them
  ownBackground: boolean // off for the sample's slides, which have their own
  fills: boolean // whether a template goes on this slide or on a new one
  ink: { presets: string[]; recent: string[] } // colors to choose from
  onPresets: (presets: string[]) => void
  onPick: (layout: LayoutName, look: Look | null) => void
  own: Own[]
  onOwn: () => void
  onReuse: (own: Own) => void
  onColors: (look: Look) => void // for the whole website
  onDesign: (design: Design) => void // for this slide
  logo: OwnLogo | undefined
  onLogo: (corner: Corner) => void // see it, change it or make one
  onClose: () => void
}

type Corner = { right: number; below: number }

const TABS = { layout: 'Layout', background: 'Background' }

/** Everything about how a slide is set up: colors, letters, layout and background. */
export function TemplatesCard(props: CardProps) {
  const { design, look: first, strip, ownBackground, fills, ink, onPresets, onPick, own, onOwn, onReuse, onColors, onDesign, logo, onLogo, onClose } = props
  const corner = { right: strip === 'right' ? 108 : 14, below: strip === 'bottom' ? 74 : 0 }
  const [tab, setTab] = useState<keyof typeof TABS>('layout')
  const fonts = useRef<HTMLDivElement>(null)
  const [look, setLook] = useState(first)
  const now = design ?? look
  const plain = useMemo(() => ({ palette: 'blue', style: 'modern', art: 'plain', ...look, ...design }) as Design, [look, design])

  // The pictures follow a moment later, so the wheel never waits for them.
  const calmLook = useDeferredValue(look)
  const calmPlain = useDeferredValue(plain)

  const ownFonts = useOwnFonts()
  // Starts at the chosen letters, and goes to a font you just added.
  const chosenOwn = now?.style.startsWith('own:') ? now.style : undefined
  useEffect(() => startAtChosen(fonts.current), [chosenOwn])
  const addFont = useAddFont((name) => restyle(`own:${name}`))

  function restyle(style: StyleName) {
    setLook({ palette: plain.palette, style })
    if (ownBackground) onDesign({ ...plain, style })
  }

  function recolor(palette: AnyPalette) {
    const next = { palette, style: plain.style }
    setLook(next)
    onColors(next)
  }

  return (
    <Popover title="Design" anchor={new DOMRect()} corner={corner} width={372} onClose={onClose}>
      <button type="button" className="logo-row" onClick={() => onLogo(corner)}>
        <Shown logo={logo} />
        <span>
          <b>Logo</b>
          <small>{logo ? 'Edit or replace it' : 'Make one or add yours'}</small>
        </span>
        <ChevronIcon />
      </button>
      <OwnColors palette={plain.palette} ink={ink} onPresets={onPresets} onChange={recolor} />
      <p className="note">Or take a ready-made mix</p>
      <div className="palettes" role="group" aria-label="Colors">
        {(Object.keys(PALETTES) as PaletteName[]).map((name) => {
          const { paper, main, ink } = PALETTES[name]
          return (
            <button
              key={name}
              type="button"
              aria-label={PALETTES[name].name}
              aria-pressed={now?.palette === name}
              onClick={() => recolor(name)}
            >
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <circle cx="20" cy="20" r="19.5" fill={paper} />
                <path d="M20 11a9 9 0 010 18z" fill={main} />
                <path d="M20 11a9 9 0 000 18z" fill={ink} />
              </svg>
            </button>
          )
        })}
      </div>
      <div ref={fonts} className="fonts" role="group" aria-label="Letters">
        {addFont.tile}
        {[...ownFonts.map((name): StyleName => `own:${name}`), ...(Object.keys(STYLES) as StyleName[])].map((style) => {
          const { name, heading } = styleOf({ palette: plain.palette, style })
          return (
            <button key={style} type="button" aria-pressed={now?.style === style} onClick={() => restyle(style)}>
              <span aria-hidden="true" style={{ ...fontStyle({ font: 'heading', face: heading }), lineHeight: undefined }}>
                Aa
              </span>
              <small>{name}</small>
            </button>
          )
        })}
      </div>
      {addFont.problem}
      {ownBackground && <Segments label="What to change" options={TABS} value={tab} onChange={setTab} />}
      {ownBackground && tab === 'background' ? (
        <div className="templates">
          {(Object.keys(ARTS) as ArtName[]).map((art) => (
            <button
              key={art}
              type="button"
              aria-pressed={design?.art === art}
              onClick={() => onDesign({ ...plain, art })}
            >
              <span className="template-picture">
                <Background design={calmPlain} art={art} />
              </span>
              {ARTS[art]}
            </button>
          ))}
        </div>
      ) : (
        <>
          {!fills && <p className="note">Your slide stays as it is. The template goes on a new one.</p>}
          <TemplatePictures look={calmLook} onPick={(layout) => onPick(layout, look)} own={own} onOwn={onOwn} onReuse={onReuse} />
        </>
      )}
    </Popover>
  )
}

const COUNTS = { 1: 'Mono', 2: 'Duo', 3: 'Trio' }
type Count = keyof typeof COUNTS
const PARTS: Record<Count, Partial<Record<keyof Three, string>>> = {
  1: { main: 'Main' },
  2: { main: 'Main', paper: 'Background' },
  3: { main: 'Main', second: 'Second', paper: 'Background' },
}

type OwnColorsProps = {
  palette: AnyPalette
  ink: CardProps['ink']
  onPresets: (presets: string[]) => void
  onChange: (palette: AnyPalette) => void
}

/** One, two or three colors of your own. The ones you leave out are remembered, in case you want them back. */
function OwnColors({ palette, ink, onPresets, onChange }: OwnColorsProps) {
  const now = threeOf(palette, paletteOf({ palette }))
  const [kept, setKept] = useState(now.colors)
  const [picking, setPicking] = useState<{ part: keyof Three; anchor: DOMRect } | null>(null)
  const parts = PARTS[now.count]
  const colors: Three = { ...kept, ...pick(now.colors, Object.keys(parts) as (keyof Three)[]) }

  function choose(count: Count, change: Partial<Three> = {}) {
    const next = { ...colors, ...change }
    setKept(next)
    onChange(nameOf(pick(next, Object.keys(PARTS[count]) as (keyof Three)[]) as Three))
  }

  return (
    <>
      <div className="segments" role="group" aria-label="How many colors">
        {([1, 2, 3] as const).map((count) => (
          <button key={count} type="button" aria-pressed={count === now.count} onClick={() => choose(count)}>
            {COUNTS[count]}
          </button>
        ))}
      </div>
      <div className="own-colors">
        {(Object.keys(parts) as (keyof Three)[]).map((part) => (
          <button
            key={part}
            type="button"
            aria-label={`${parts[part]} color`}
            aria-expanded={picking?.part === part}
            onClick={(event) =>
              setPicking(picking?.part === part ? null : { part, anchor: event.currentTarget.getBoundingClientRect() })
            }
          >
            <span style={{ background: colors[part] }} />
            {parts[part]}
          </button>
        ))}
      </div>
      {picking &&
        createPortal(
        <ColorPicker
          title={parts[picking.part] ?? 'Color'}
          anchor={picking.anchor}
          color={colors[picking.part]}
          presets={ink.presets}
          recent={ink.recent}
          onPick={(color) => choose(now.count, { [picking.part]: color })}
          onPresets={onPresets}
          onClose={() => setPicking(null)}
        />,
        document.querySelector('.studio')!, // next to this card, not inside it
      )}
    </>
  )
}

const pick = (from: Three, parts: (keyof Three)[]): Partial<Three> =>
  Object.fromEntries(parts.map((part) => [part, from[part]]))

function Background({ design, art }: { design: Design; art: ArtName }) {
  const slide = useMemo(() => slideWith({ ...design, art }), [design, art])
  return <SlidePicture slide={slide} things={NO_THINGS} />
}
