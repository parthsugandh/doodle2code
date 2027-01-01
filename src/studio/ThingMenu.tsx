import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ColorPicker } from '../draw/ColorPicker'
import { Popover, Segments } from '../draw/Popover'
import { changeShape, type Finish } from '../draw/shapes'
import { HEADER } from './dock'
import {
  BoxIcon,
  ButtonIcon,
  CubeIcon,
  DeleteIcon,
  FinishIcon,
  IconIcon,
  LayersIcon,
  LinkArrowIcon,
  LogoIcon,
  LookIcon,
  MotionIcon,
  PictureIcon,
  ShapesIcon,
  WordsIcon,
} from './icons'
import type { Pull } from './LinkLayer'
import { SaveLogo } from './LogoCard'
import type { OwnLogo } from './ownLogo'
import { PlainButton } from './Palette'
import type { Settings } from './settings'
import type { Slide } from './site'
import { isWeb } from './links'
import { FeelPicker, LookPicker, MomentPicker, ArrivalPicker, MotionPicker, RoutePicker } from './LookPicker'
import { readyOf, recolor } from './readyShapes'
import { canWrap, flatten, solidFor, solidify, wrapWords } from './solids'
import { SolidPicker } from './SolidPicker'
import { WrapPicker } from './WrapPicker'
import { answers, colorAt, withTouch, type Moment } from './touch'
import { faceOf, kindOf, kindName, KINDS, MOTIONS, type Kind, type Motion, type Thing } from './things'
import { ZOOMED } from './useGlide'

const KIND_ICONS = { button: ButtonIcon, icon: IconIcon, box: BoxIcon }
const MOVES = { seen: 'Scrolled to', tapped: 'Tapped', always: 'Path' }
const FINISHES: Record<Finish, string> = { sketch: 'Sketch', smooth: 'Smooth', perfect: 'Perfect' }

type Props = {
  thing: Thing
  things: Thing[] // everything on this slide
  places: Slide[] // where it could go
  settings: Settings
  onSettings: (part: Partial<Settings>) => void
  /** Changes with the same `gesture` count as one step to undo. */
  onChange: (thing: Thing, gesture?: string) => void
  onWrite: () => void // change the words of a text you added
  linkName: string | null // where it goes, in words
  away: boolean // out of sight, while you pull an arrow out of it
  onPull?: (pull: Pull) => void // starts that arrow; not for a logo, which always goes to the home page
  onLogo?: (logo: OwnLogo, problem: string) => void // not on the sheet where you make it
  onRoute: () => void // you go on to draw the path it moves along
  onDelete: () => void
}

type Panel = { corner?: { left?: number; right?: number }; name: 'words' | 'finish' | 'fill' | 'look' | 'motion' | 'about' | 'solid' | 'logo'; anchor: DOMRect }

const GAP = 18
const TURN_GAP = 30 // below the round arrow that turns it
const EDGE = 12
const ROOMY = 1000 // px
const TOOLS = 108 // the room the tools take up at their edge of the screen

const BESIDE = 16 // between the thing and the arrow that links it

type Rect = { left: number; top: number; right: number; bottom: number }

/** A place next to something where nothing else is: on its right, its left, or at one of its corners. */
function besideIt(box: Rect, width: number, height: number, inTheWay: Rect[]): { x: number; y: number; covers: number } {
  const middle = (box.top + box.bottom - height) / 2
  const [right, left] = [box.right + BESIDE, box.left - BESIDE - width]
  const [above, below] = [box.top - BESIDE - height, box.bottom + BESIDE]
  const center = (box.left + box.right - width) / 2
  const places: [number, number][] = [
    [right, middle],
    [left, middle],
    [right, above],
    [left, above],
    [center, above],
    [box.right - width, above],
    [box.left, above],
    [right, below],
    [left, below],
    [center, below],
  ]
  const onScreen = places.filter(
    ([x, y]) => x >= EDGE && x + width <= innerWidth - EDGE && y >= HEADER && y + height <= innerHeight - EDGE,
  )
  if (onScreen.length === 0) onScreen.push([innerWidth - EDGE - width, Math.max(HEADER, middle)])
  // How much of it lies on something else. The first place without any wins.
  const spots = onScreen.map(([x, y]) => {
    const covers = inTheWay.reduce((sum, r) => {
      const across = Math.min(x + width, r.right) - Math.max(x, r.left)
      const down = Math.min(y + height, r.bottom) - Math.max(y, r.top)
      return sum + (across > 0 && down > 0 ? across * down : 0)
    }, 0)
    return { x, y, covers }
  })
  return spots.reduce((best, spot) => (spot.covers < best.covers ? spot : best))
}

/** Floats next to the thing you chose, and turns a drawing into something that works. */
export function ThingMenu({ thing, things, places, settings, onSettings, onChange, onWrite, linkName, away, onPull, onLogo, onRoute, onDelete }: Props) {
  const menu = useRef<HTMLDivElement>(null)
  const arrow = useRef<HTMLButtonElement>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [moment, setMoment] = useState<Moment>('rest')
  const [moving, setMoving] = useState<keyof typeof MOVES>(thing.route ? 'always' : 'seen')
  const kind = kindOf(thing)
  const canPress = answers(thing)
  const at = canPress ? moment : 'rest'
  const { content, solid } = thing
  const ready = readyOf(thing)
  const face = solid ? faceOf(thing) : thing.fill
  // On a slide, 3D is for what you drew yourself. Ready-made shapes that already have it keep it.
  const canBeSolid = !onLogo || !ready || solid !== undefined
  // Words and ready-made buttons are not a logo. What you drew, a shape, an icon or a picture can be.
  const canBeLogo = content?.type !== 'text' && !(ready && kind === 'button')
  const motions = (Object.keys(MOTIONS) as Motion[]).filter((m) => (!content && !solid) || m !== 'draw')

  // Sits under the thing, or above it when there is no room. It follows while you scroll, zoom
  // or drag, so set the position directly instead of drawing everything again.
  const { spot, strip } = settings
  useLayoutEffect(() => {
    const roomAt = (edge: string) => (spot.startsWith(edge) || strip === edge ? TOOLS : EDGE)
    const lowest = innerHeight - roomAt('bottom')
    const highest = Math.max(HEADER, spot.startsWith('top') ? TOOLS + 60 : 0) // under the logo and Try it
    const follow = () => {
      const target = document.querySelector(`[data-thing="${thing.id}"]`)?.getBoundingClientRect()
      const element = menu.current
      if (!target || !element) return
      const { offsetWidth: width, offsetHeight: height } = element
      const below = target.bottom + (solid ? TURN_GAP : GAP)
      const top = below + height < lowest ? below : target.top - GAP - height
      const left = target.left + target.width / 2 - width / 2
      const x = Math.max(roomAt('left'), Math.min(left, innerWidth - width - roomAt('right')))
      const y = Math.max(highest, Math.min(top, lowest - height))
      element.style.translate = `${x}px ${y}px`

      const button = arrow.current
      if (!button) return
      const menuBox = { left: x, top: y, right: x + width, bottom: y + height }
      const others = [...document.querySelectorAll(`.canvas .thing:not(.thing-box, [data-thing="${thing.id}"])`)]
      const fixed = [...document.querySelectorAll('.palette, .slides, .brand')]
      const inTheWay = [menuBox, ...[...others, ...fixed].map((e) => e.getBoundingClientRect())]
      // With the name of the page where there is room for it, and without where there is not.
      delete button.dataset.short
      let place = besideIt(target, button.offsetWidth, button.offsetHeight, inTheWay)
      if (place.covers > 0) {
        button.dataset.short = ''
        place = besideIt(target, button.offsetWidth, button.offsetHeight, inTheWay)
      }
      button.style.translate = `${place.x}px ${place.y}px`
    }
    follow()
    addEventListener('scroll', follow, { capture: true, passive: true })
    addEventListener(ZOOMED, follow, { capture: true })
    addEventListener('resize', follow)
    return () => {
      removeEventListener('scroll', follow, { capture: true })
      removeEventListener(ZOOMED, follow, { capture: true })
      removeEventListener('resize', follow)
    }
  })

  // While you choose the color for a moment, your button shows it.
  const shows = panel?.name === 'fill' ? at : 'rest'
  useEffect(() => {
    const element = document.querySelector<HTMLElement>(`.canvas [data-thing="${thing.id}"]`)
    if (!element || shows === 'rest') return
    element.dataset.shows = shows
    return () => void delete element.dataset.shows
  }, [shows, thing.id])

  const opener = (name: Panel['name']) => ({
    pressed: panel?.name === name,
    onClick: (event: { currentTarget: HTMLButtonElement }) =>
      setPanel({ name, anchor: event.currentTarget.getBoundingClientRect() }),
  })
  const close = () => setPanel(null)
  /** With room to spare, a big panel stays out of the way, so that you see what you change. */
  const aside = () => {
    const target = document.querySelector(`.canvas [data-thing="${thing.id}"]`)?.getBoundingClientRect()
    if (!target || innerWidth < ROOMY) return undefined
    const side = target.left + target.width / 2 > innerWidth / 2 + 1 ? 'left' : 'right'
    return { [side]: spot === side || strip === side ? TOOLS : 16 }
  }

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
      <div ref={menu} className={`thing-menu glass${away ? ' away' : ''}`} role="toolbar" aria-label="What you drew">
        {content?.type === 'text' && (
          <PlainButton label="Change the words" text="Words" onClick={onWrite}>
            <WordsIcon />
          </PlainButton>
        )}
        {content?.type === 'picture' && (
          <>
            <PlainButton label="Describe the picture" text="Describe" {...opener('about')}>
              <PictureIcon />
            </PlainButton>
            <PlainButton
              label="Behind the words"
              text="Behind"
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
            {(kind === 'button' || canWrap(thing)) && (
              <PlainButton
                label={kind === 'button' ? 'Words and link' : 'Words around it'}
                text="Words"
                pressed={panel?.name === 'words'}
                onClick={(event) => {
                  // Something you do not press has no words yet, so show some right away.
                  if (kind !== 'button' && !solid?.wrap) onChange(wrapWords(thing, 'around'))
                  setPanel({ name: 'words', anchor: event.currentTarget.getBoundingClientRect(), corner: canWrap(thing) ? aside() : undefined })
                }}
              >
                <WordsIcon />
              </PlainButton>
            )}
            {!ready && (!solid || solid.shape === 'own') && (
              <PlainButton label="Line style" text="Line" {...opener('finish')}>
                <FinishIcon />
              </PlainButton>
            )}
            <PlainButton label="Fill color" text="Color" {...opener('fill')}>
              <span className={face ? 'fill-dot' : 'fill-dot none'} style={{ color: face ?? '#fff' }} />
            </PlainButton>
            {canBeSolid && (
              <PlainButton
                label="3D"
                text="3D"
                pressed={solid !== undefined}
                onClick={(event) => {
                  if (!solid) onChange(solidify(thing, solidFor(thing)))
                  setPanel({ name: 'solid', anchor: event.currentTarget.getBoundingClientRect(), corner: aside() })
                }}
              >
                <CubeIcon />
              </PlainButton>
            )}
            <PlainButton label="Effects" text={thing.solid ? 'Surface' : 'Effects'} {...opener('look')}>
              <LookIcon />
            </PlainButton>
          </>
        )}
        {onLogo && (
          <PlainButton label="Motion" text="Motion" {...opener('motion')}>
            <MotionIcon />
          </PlainButton>
        )}
        {onLogo && canBeLogo && (
          <PlainButton label="Save as my logo" text="Logo" {...opener('logo')}>
            <LogoIcon />
          </PlainButton>
        )}
        <PlainButton label="Delete" text="Delete" className="danger" onClick={onDelete}>
          <DeleteIcon />
        </PlainButton>
      </div>

      {onPull && kind !== 'box' && !(content?.type === 'text' && content.folds) && (
        <button
          ref={arrow}
          type="button"
          className={`link-handle${linkName === null ? '' : ' linked'}`}
          aria-label={linkName === null ? 'Link to…' : `Goes to ${linkName}`}
          onPointerDown={(event) => {
            // Capturing keeps the moves coming, wherever the arrow is pulled.
            event.currentTarget.setPointerCapture(event.pointerId)
            const { clientX: x, clientY: y, pointerId } = event
            close()
            onPull({ from: { thing: thing.id }, x, y, pointerId })
          }}
          onClick={(event) => {
            // The keyboard and VoiceOver press it without a pointer.
            if (event.detail > 0) return
            const { x, y } = event.currentTarget.getBoundingClientRect()
            onPull({ from: { thing: thing.id }, x, y, pointerId: null })
          }}
        >
          <LinkArrowIcon />
          {linkName !== null && <span>{linkName}</span>}
        </button>
      )}

      {panel?.name === 'words' && (
        <Popover title={kind === 'button' ? 'Button' : 'Words'} anchor={panel.anchor} corner={panel.corner} width={canWrap(thing) ? 330 : 300} onClose={close}>
          <label className="field">
            Words
            <input
              value={thing.words}
              maxLength={40}
              onChange={(event) => onChange({ ...thing, words: event.target.value }, `words ${thing.id}`)}
            />
          </label>
          {kind === 'button' && (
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
          )}
          {canWrap(thing) && <WrapPicker thing={thing} settings={settings} onSettings={onSettings} onChange={onChange} />}
        </Popover>
      )}

      {panel?.name === 'about' && content?.type === 'picture' && (
        <Popover title="Picture" anchor={panel.anchor} width={300} onClose={close}>
          <label className="field">
            What does it show?
            <input
              value={content.about}
              maxLength={200}
              placeholder="Our team at work"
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
          title={canPress ? 'Color' : 'Fill'}
          anchor={panel.anchor}
          color={at === 'rest' ? (face ?? settings.color) : colorAt(thing, at)}
          presets={settings.presets}
          recent={settings.recent}
          onPick={(color) =>
            onChange(at === 'rest' ? recolor(thing, color) : withTouch(thing, { [at]: color }), `${at} ${thing.id}`)
          }
          onPresets={(presets) => onSettings({ presets })}
          onNone={
            at === 'rest'
              ? thing.solid
                ? undefined
                : () => onChange({ ...thing, fill: null })
              : thing.touch?.[at]
                ? () => onChange(withTouch(thing, { [at]: undefined }))
                : undefined
          }
          noneText={at === 'rest' ? undefined : 'Follow the normal color'}
          onClose={close}
        >
          {canPress && <MomentPicker thing={thing} value={at} onChange={setMoment} />}
        </ColorPicker>
      )}

      {panel?.name === 'solid' && (
        <Popover
          title="3D"
          anchor={panel.anchor}
          corner={panel.corner}
          width={330}
          action={
            solid && (
              // For when you did not mean to make it 3D.
              <button
                type="button"
                className="popover-action"
                onClick={() => {
                  onChange(flatten(thing))
                  close()
                }}
              >
                Back to flat
              </button>
            )
          }
          onClose={close}
        >
          <SolidPicker thing={thing} onChange={onChange} />
        </Popover>
      )}

      {panel?.name === 'look' && (
        <Popover title={thing.solid ? 'Surface' : 'Effects'} anchor={panel.anchor} width={320} onClose={close}>
          <LookPicker thing={thing} onPick={(look) => onChange({ ...thing, look })} />
          {canPress && <FeelPicker thing={thing} onPick={(feel) => onChange(withTouch(thing, { feel }))} />}
        </Popover>
      )}

      {onLogo && panel?.name === 'logo' && <SaveLogo thing={thing} things={things} anchor={panel.anchor} onSave={onLogo} onClose={close} />}

      {panel?.name === 'motion' && (
        <Popover title="Motion" anchor={panel.anchor} width={320} height={180} onClose={close}>
          <Segments label="When it moves" options={MOVES} value={moving} onChange={setMoving} />
          {moving === 'seen' ? (
            <ArrivalPicker thing={thing} onPick={(arrives) => onChange({ ...thing, arrives })} />
          ) : moving === 'always' ? (
            <RoutePicker
              route={thing.route}
              onDraw={() => {
                close()
                onRoute()
              }}
              onChange={(route) => onChange({ ...thing, route })}
            />
          ) : (
            <MotionPicker thing={thing} motions={motions} onPick={(motion) => onChange({ ...thing, motion })} />
          )}
        </Popover>
      )}
    </>
  )
}
