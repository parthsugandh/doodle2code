import { useLayoutEffect, useRef, useState } from 'react'
import { ColorPicker } from '../draw/ColorPicker'
import { Popover, Segments } from '../draw/Popover'
import { changeShape, type Finish } from '../draw/shapes'
import {
  BoxIcon,
  ButtonIcon,
  DeleteIcon,
  FinishIcon,
  IconIcon,
  LayersIcon,
  LookIcon,
  MotionIcon,
  PictureIcon,
  ShapesIcon,
  WordsIcon,
} from './icons'
import { PlainButton } from './Palette'
import type { Settings } from './settings'
import type { Slide } from './site'
import { isWeb } from './links'
import { LookPicker } from './LookPicker'
import { readyOf, recolor } from './readyShapes'
import { kindOf, kindName, KINDS, MOTIONS, type Kind, type Motion, type Thing } from './things'

const KIND_ICONS = { button: ButtonIcon, icon: IconIcon, box: BoxIcon }
const FINISHES: Record<Finish, string> = { sketch: 'Sketch', smooth: 'Smooth', perfect: 'Perfect' }

type Props = {
  thing: Thing
  places: Slide[] // where it could go
  settings: Settings
  onSettings: (part: Partial<Settings>) => void
  /** Changes with the same `gesture` count as one step to undo. */
  onChange: (thing: Thing, gesture?: string) => void
  onWrite: () => void // change the words of a text you added
  onDelete: () => void
}

type Panel = { name: 'words' | 'finish' | 'fill' | 'look' | 'motion' | 'about'; anchor: DOMRect }

const GAP = 18
const EDGE = 12
const TOOLS = 108 // the room the tools take up at their edge of the screen

/** Floats next to the thing you chose, and turns a drawing into something that works. */
export function ThingMenu({ thing, places, settings, onSettings, onChange, onWrite, onDelete }: Props) {
  const menu = useRef<HTMLDivElement>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const kind = kindOf(thing)
  const { content } = thing
  const ready = readyOf(thing)
  const motions = (Object.keys(MOTIONS) as Motion[]).filter((m) => !content || m !== 'draw')

  // Sits under the thing, or above it when there is no room. It follows while you scroll
  // or drag, so set the position directly instead of drawing everything again.
  const { spot } = settings
  useLayoutEffect(() => {
    const roomAt = (edge: string) => (spot.startsWith(edge) ? TOOLS : EDGE)
    const lowest = innerHeight - roomAt('bottom')
    const highest = Math.max(76, roomAt('top') + 60) // under the logo and Try it
    const follow = () => {
      const target = document.querySelector(`[data-thing="${thing.id}"]`)?.getBoundingClientRect()
      const element = menu.current
      if (!target || !element) return
      const { offsetWidth: width, offsetHeight: height } = element
      const below = target.bottom + GAP
      const top = below + height < lowest ? below : target.top - GAP - height
      const left = target.left + target.width / 2 - width / 2
      const x = Math.max(roomAt('left'), Math.min(left, innerWidth - width - roomAt('right')))
      const y = Math.max(highest, Math.min(top, lowest - height))
      element.style.translate = `${x}px ${y}px`
    }
    follow()
    addEventListener('scroll', follow, { capture: true, passive: true })
    addEventListener('resize', follow)
    return () => {
      removeEventListener('scroll', follow, { capture: true })
      removeEventListener('resize', follow)
    }
  })

  const opener = (name: Panel['name']) => ({
    pressed: panel?.name === name,
    onClick: (event: { currentTarget: HTMLButtonElement }) =>
      setPanel({ name, anchor: event.currentTarget.getBoundingClientRect() }),
  })
  const close = () => setPanel(null)

  function setFinish(finish: Finish) {
    onSettings({ finish }) // new drawings start with it too
    onChange({ ...thing, finish, strokes: changeAll({ finish }) })
  }

  function changeAll(part: Parameters<typeof changeShape>[2]) {
    return thing.strokes.reduce((all, { id }) => changeShape(all, id, part), thing.strokes)
  }

  const smoothness = thing.strokes.find((s) => s.shape)?.shape?.smoothness
  const exact = thing.strokes.map((s) => s.shape?.perfect?.name).filter((name) => name !== undefined)

  return (
    <>
      <div ref={menu} className="thing-menu glass" role="toolbar" aria-label="What you drew">
        {content?.type === 'text' && (
          <PlainButton label="Change the words" onClick={onWrite}>
            <WordsIcon />
          </PlainButton>
        )}
        {content?.type === 'picture' && (
          <>
            <PlainButton label="Describe the picture" {...opener('about')}>
              <PictureIcon />
            </PlainButton>
            <PlainButton
              label="Behind the words"
              pressed={content.behind}
              onClick={() => onChange({ ...thing, content: { ...content, behind: !content.behind } })}
            >
              <LayersIcon />
            </PlainButton>
          </>
        )}
        {!content && (
          <>
            <div className="kinds" role="group" aria-label="Kind">
              {(Object.keys(KINDS) as Kind[]).map((key) => {
                const Icon = ready && key === 'icon' ? ShapesIcon : KIND_ICONS[key]
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={key === kind}
                    onClick={() => onChange({ ...thing, kind: key })}
                  >
                    <Icon />
                    {kindName(thing, key)}
                  </button>
                )
              })}
            </div>
            <span className="hairline" />
            {kind === 'button' && (
              <PlainButton label="Words and link" {...opener('words')}>
                <WordsIcon />
              </PlainButton>
            )}
            {!ready && (
              <PlainButton label="Line style" {...opener('finish')}>
                <FinishIcon />
              </PlainButton>
            )}
            <PlainButton label="Fill color" {...opener('fill')}>
              <span className={thing.fill ? 'fill-dot' : 'fill-dot none'} style={{ color: thing.fill ?? '#fff' }} />
            </PlainButton>
            <PlainButton label="Look" {...opener('look')}>
              <LookIcon />
            </PlainButton>
          </>
        )}
        <PlainButton label="Motion" {...opener('motion')}>
          <MotionIcon />
        </PlainButton>
        <PlainButton label="Delete" className="danger" onClick={onDelete}>
          <DeleteIcon />
        </PlainButton>
      </div>

      {panel?.name === 'words' && (
        <Popover title="Button" anchor={panel.anchor} width={300} onClose={close}>
          <label className="field">
            Words
            <input
              value={thing.words}
              maxLength={40}
              onChange={(event) => onChange({ ...thing, words: event.target.value }, `words ${thing.id}`)}
            />
          </label>
          <label className="field">
            Goes to
            <select
              value={thing.goesTo ?? ''}
              onChange={(event) => onChange({ ...thing, goesTo: event.target.value || null })}
            >
              <option value="">Nowhere yet</option>
              {thing.goesTo && isWeb(thing.goesTo) && (
                <option value={thing.goesTo}>{thing.goesTo}</option>
              )}
              {places.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name || 'Untitled'}
                </option>
              ))}
            </select>
          </label>
        </Popover>
      )}

      {panel?.name === 'about' && content?.type === 'picture' && (
        <Popover title="Picture" anchor={panel.anchor} width={300} onClose={close}>
          <label className="field">
            What does it show?
            <input
              value={content.about}
              maxLength={200}
              placeholder="A blue vase on a table"
              onChange={(event) =>
                onChange({ ...thing, content: { ...content, about: event.target.value } }, `about ${thing.id}`)
              }
            />
          </label>
          <p className="note">Read aloud to visitors who cannot see it, and used by search engines.</p>
        </Popover>
      )}

      {panel?.name === 'finish' && (
        <Popover title="Line style" anchor={panel.anchor} width={300} onClose={close}>
          <Segments label="Line style" options={FINISHES} value={thing.finish} onChange={setFinish} />
          {thing.finish === 'smooth' && smoothness !== undefined && (
            <label className="field">
              Smoothness
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={smoothness}
                onChange={(event) =>
                  onChange(
                    { ...thing, strokes: changeAll({ smoothness: Number(event.target.value) }) },
                    `smoothness ${thing.id}`,
                  )
                }
              />
            </label>
          )}
          {thing.finish === 'perfect' && (
            <p className="note">
              {exact.length > 0
                ? `Found: ${[...new Set(exact)].join(', ')}.`
                : 'No exact shape is close enough, so this stays smooth.'}
            </p>
          )}
        </Popover>
      )}

      {panel?.name === 'fill' && (
        <ColorPicker
          title="Fill"
          anchor={panel.anchor}
          color={thing.fill ?? settings.color}
          presets={settings.presets}
          recent={settings.recent}
          onPick={(fill) => onChange(recolor(thing, fill), `fill ${thing.id}`)}
          onPresets={(presets) => onSettings({ presets })}
          onNone={() => onChange({ ...thing, fill: null })}
          onClose={close}
        />
      )}

      {panel?.name === 'look' && (
        <Popover title="Look" anchor={panel.anchor} width={320} onClose={close}>
          <LookPicker thing={thing} onPick={(look) => onChange({ ...thing, look })} />
        </Popover>
      )}

      {panel?.name === 'motion' && (
        <Popover title="Motion" anchor={panel.anchor} width={240} onClose={close}>
          <div className="choices" role="group" aria-label="Motion">
            {motions.map((motion) => (
              <button
                key={motion}
                type="button"
                aria-pressed={motion === thing.motion}
                onClick={() => onChange({ ...thing, motion })}
              >
                {MOTIONS[motion]}
              </button>
            ))}
          </div>
          <p className="note">Plays when someone taps it. Float never stops, and Follow leans towards a finger or mouse.</p>
        </Popover>
      )}
    </>
  )
}
