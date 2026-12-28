import { useEffect, useMemo, useState } from 'react'
import { Popover, Segments } from '../draw/Popover'
import { ARTS, PALETTES, STYLES, type ArtName, type Design, type Look, type PaletteName, type StyleName } from './designs'
import { sizeOfText } from './measure'
import { SLIDE_HEIGHT, type Slide } from './site'
import { SlidePicture } from './SlidePicture'
import { LAYOUT_NAMES, LAYOUTS, makeLayout, styleReady, type LayoutName } from './templates'
import type { Thing } from './things'

type PicturesProps = {
  look: Look | null // null: every template in its own colors and letters
  onPick: (layout: LayoutName) => void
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
function TemplatePictures({ look, onPick }: PicturesProps) {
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
  ownBackground: boolean // off for the sample's slides, which have their own
  fills: boolean // whether a template goes on this slide or on a new one
  onPick: (layout: LayoutName, look: Look | null) => void
  onDesign: (design: Design) => void
  onClose: () => void
}

const TABS = { layout: 'Layout', background: 'Background' }

/** Everything about how a slide is set up: colors, letters, layout and background. */
export function TemplatesCard({ design, look: first, ownBackground, fills, onPick, onDesign, onClose }: CardProps) {
  const [tab, setTab] = useState<keyof typeof TABS>('layout')
  const [look, setLook] = useState(first)
  const now = design ?? look
  const plain = useMemo(() => ({ palette: 'blue', style: 'modern', art: 'plain', ...look, ...design }) as Design, [look, design])

  function restyle(change: Partial<Look>) {
    const next = { palette: plain.palette, style: plain.style, ...change }
    setLook(next)
    if (ownBackground) onDesign({ ...next, art: plain.art })
  }

  return (
    <Popover title="Template" anchor={new DOMRect()} corner={{ right: 14 }} width={372} onClose={onClose}>
      <div className="palettes" role="group" aria-label="Colors">
        {(Object.keys(PALETTES) as PaletteName[]).map((name) => {
          const { paper, main, ink } = PALETTES[name]
          return (
            <button
              key={name}
              type="button"
              aria-label={PALETTES[name].name}
              aria-pressed={now?.palette === name}
              onClick={() => restyle({ palette: name })}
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
      <div className="segments letters" role="group" aria-label="Letters">
        {(Object.keys(STYLES) as StyleName[]).map((name) => (
          <button
            key={name}
            type="button"
            className={`letters-${name}`}
            aria-pressed={now?.style === name}
            onClick={() => restyle({ style: name })}
          >
            {STYLES[name].name}
          </button>
        ))}
      </div>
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
                <Background design={plain} art={art} />
              </span>
              {ARTS[art]}
            </button>
          ))}
        </div>
      ) : (
        <>
          {!fills && <p className="note">Your slide stays as it is. The template goes on a new one.</p>}
          <TemplatePictures look={look} onPick={(layout) => onPick(layout, look)} />
        </>
      )}
    </Popover>
  )
}

const NO_THINGS: Thing[] = []

function Background({ design, art }: { design: Design; art: ArtName }) {
  const slide = useMemo(() => slideWith({ ...design, art }), [design, art])
  return <SlidePicture slide={slide} things={NO_THINGS} />
}
