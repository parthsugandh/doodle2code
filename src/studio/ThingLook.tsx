import { useId, useMemo, type CSSProperties } from 'react'
import { brightness, lighter } from '../draw/color'
import { pointsAlong } from '../shape/flatten'
import { AllOpen, FoldList } from './FoldList'
import { fontStyle } from './fonts'
import { Ink } from './Ink'
import { Photo } from './Photo'
import type { DrawnStroke } from '../draw/drawing'
import { SolidLook } from './SolidLook'
import { movesOf } from './solidSpec'
import type { SolidShape } from './solids'
import type { Answer } from './touch'
import type { Wrap } from './wrapping'
import { bodyOf, canLook, faceOf, frameOf, kindOf, placeOf, turnOf, wordsStyle, type Thing } from './things'

type LookProps = {
  thing: Thing
  drawsItself?: boolean
  answer?: Answer // when its colors change as someone touches it; studio.css says which one shows
  plays?: 'once' | 'always' // the motion of a solid; studio.css does all the others
  small?: boolean
  finished?: boolean // on the finished website questions open and close
}

/** How a thing looks, without anything you can press. */
export function ThingLook(props: LookProps) {
  const { content, scale } = props.thing
  const { answer } = props
  if (props.thing.solid) return <SolidThing {...props} />
  if (!content) return <Drawing {...props} />
  if (content.type === 'picture') return <Photo file={content.file} about={content.about} />
  const { text, font, color, width, folds } = content
  const style = { ...fontStyle(content), color: answer ? 'var(--words)' : color, width, transform: `scale(${scale})` }
  if (folds && props.finished) {
    return (
      <div className={`text text-${font} folds`} style={{ ...style, whiteSpace: 'pre-line' }}>
        <FoldList text={text} folds={folds} />
      </div>
    )
  }
  return (
    <span className={`text text-${font}`} style={style}>
      {folds ? <AllOpen text={text} /> : text}
    </span>
  )
}

function SolidThing({ thing, answer, plays, small }: LookProps) {
  const isButton = kindOf(thing) === 'button'
  const { shape, wrap } = thing.solid!
  return (
    <SolidLook
      thing={thing}
      colored={Boolean(answer?.face)}
      moves={movesOf(thing, plays)}
      small={small}
      words={
        wrap ? (
          <span className="words wrapped" style={wrappedStyle(thing, wrap, answer)}>
            {thing.words}
          </span>
        ) : (
          isButton && <Words thing={thing} color={answer?.words && 'var(--words)'} fit={FITS[shape]} />
        )
      }
      flat={<Drawing thing={thing} answer={answer} />}
    />
  )
}

/** The stage draws these words on the solid itself. Here they only say how, and are there to be read aloud. */
const wrappedStyle = (thing: Thing, { face, color }: Wrap, answer?: Answer): CSSProperties => ({
  ...(face && { ...fontStyle({ font: 'heading', face }), lineHeight: undefined }),
  color: color ?? (answer?.words ? 'var(--words)' : wordsStyle(thing).color),
})

/** How much of its width has room for words. */
const FITS: Partial<Record<SolidShape, number>> = { cube: 0.72, ball: 0.85, cylinder: 0.7, cone: 0.55, pyramid: 0.6, ring: 0.5 }

/**
 * How a drawing looks, without anything you can press: its surface, its ink and its words.
 * Your ink is always drawn sharp. Light and shadow are extra layers, over it and under it.
 */
function Drawing({ thing, drawsItself, answer }: LookProps) {
  const { strokes } = thing
  const id = useId()
  const frame = frameOf(strokes)
  const body = useMemo(() => bodyOf(strokes), [strokes])
  const look = canLook(thing.look, strokes) ? thing.look : 'flat'
  const face = faceOf({ ...thing, look })

  // Glass and soft things have no drawn edge: their surface shows where they end.
  const edgeless = look === 'glass' || look === 'soft'
  const paintedInk = (stroke: DrawnStroke) => {
    // The edge of a metal thing is metal too.
    const color = look === 'metal' && face && stroke === body?.stroke ? face : stroke.color
    if (answer?.ink) return { ...stroke, color: 'var(--ink)' }
    if (answer?.face && color === face) return { ...stroke, color: 'var(--face)' } // or it would show around it
    return color === stroke.color ? stroke : { ...stroke, color }
  }
  const ink = strokes
    .filter((stroke) => !edgeless || stroke !== body?.stroke)
    .map((stroke) => (
      <Ink
        key={stroke.id}
        stroke={paintedInk(stroke)}
        drawsItself={drawsItself}
      />
    ))
  const surface = body && (face || answer?.face) && (
    <path className={look === 'glass' ? 'fill see-through' : 'fill'} d={body.path} style={{ fill: answer?.face ? 'var(--face)' : face! }} />
  )

  // How round it looks: a big surface has a softer edge than a thin line.
  const thick = body ? Math.min(frame.width, frame.height) * 0.09 : strokes[0].size * 0.4
  const round = Math.max(1.2, Math.min(thick, 14))
  const area = {
    filterUnits: 'userSpaceOnUse' as const,
    x: frame.left - 50,
    y: frame.top - 50,
    width: frame.width + 100,
    height: frame.height + 100,
    colorInterpolationFilters: 'sRGB' as const,
  }
  const solid = look === 'puffy' || look === 'metal'

  return (
    <>
      {look === 'glass' && body && <GlassPane path={body.path} frame={frame} />}
      <svg viewBox={`${frame.left} ${frame.top} ${frame.width} ${frame.height}`} aria-hidden="true">
        {look !== 'flat' && look !== 'neon' && (
          <defs>
            {/* The shadow it casts, only where the thing itself is not. */}
            <filter id={`${id}cast`} {...area}>
              <feGaussianBlur in="SourceAlpha" stdDeviation={look === 'soft' ? 7 : 6} />
              <feOffset dx={look === 'soft' ? 7 : 0} dy={look === 'soft' ? 7 : 8} />
              <feComposite in2="SourceAlpha" operator="out" result="dark" />
              <feFlood floodColor="#14161c" floodOpacity={look === 'glass' ? 0.2 : 0.3} />
              <feComposite in2="dark" operator="in" result="shadow" />
              {look === 'soft' && (
                <>
                  <feGaussianBlur in="SourceAlpha" stdDeviation="6" />
                  <feOffset dx="-7" dy="-7" />
                  <feComposite in2="SourceAlpha" operator="out" result="bright" />
                  <feFlood floodColor="#fff" floodOpacity="0.9" />
                  <feComposite in2="bright" operator="in" result="shine" />
                </>
              )}
              <feMerge>
                <feMergeNode in="shadow" />
                {look === 'soft' && <feMergeNode in="shine" />}
              </feMerge>
            </filter>
            {/* Light from the top left, and shade at the bottom right. */}
            <filter id={`${id}light`} {...area}>
              <feGaussianBlur in="SourceAlpha" stdDeviation={round} result="hill" />
              <feOffset in="hill" dx={-round * 0.7} dy={-round * 0.9} result="moved" />
              <feComposite in="SourceAlpha" in2="moved" operator="out" result="low" />
              <feFlood floodColor="#0a0c1c" floodOpacity="0.55" />
              <feComposite in2="low" operator="in" result="shade" />
              {/* Made of soft shadows, not of a light filter: that one shows ripples. */}
              <feOffset in="hill" dx={round * 0.8} dy={round} result="lit" />
              <feComposite in="SourceAlpha" in2="lit" operator="out" result="high" />
              <feFlood floodColor="#fff" floodOpacity={look === 'metal' ? 0.9 : 0.7} />
              <feComposite in2="high" operator="in" result="shine" />
              <feMerge>
                <feMergeNode in="shade" />
                <feMergeNode in="shine" />
              </feMerge>
            </filter>
            {body && (
              <clipPath id={`${id}edge`}>
                <path d={body.path} />
              </clipPath>
            )}
            <linearGradient id={`${id}sheen`} x2={look === 'glass' ? 0.7 : 0} y2="1">
              {SHEEN[look].map(([offset, color, opacity]) => (
                <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
              ))}
            </linearGradient>
          </defs>
        )}

        {look !== 'flat' && look !== 'neon' && (
          <g filter={`url(#${id}cast)`}>
            {body && <path className="fill" d={body.path} />}
            {solid && ink}
          </g>
        )}
        {surface}
        {body && (look === 'glass' || look === 'metal') && (
          <path className="fill" d={body.path} fill={`url(#${id}sheen)`} />
        )}
        {look === 'neon' ? <g style={{ filter: glow(strokes[0].color) }}>{ink}</g> : ink}
        {look === 'neon' &&
          strokes
            .filter((s) => s.isLine)
            .map(({ id: key, path, size }) => (
              <path
                key={key}
                className="line"
                d={path}
                stroke="#fff"
                strokeOpacity="0.75"
                strokeWidth={size * 0.32}
              />
            ))}
        {solid && (
          <g filter={`url(#${id}light)`}>
            {surface}
            {ink}
          </g>
        )}
        {body && look === 'puffy' && (
          // A window reflected in the top half.
          <ellipse
            className="fill"
            cx={frame.left + frame.width * 0.44}
            cy={frame.top + frame.height * 0.25}
            rx={frame.width * 0.3}
            ry={frame.height * 0.11}
            fill={`url(#${id}sheen)`}
            clipPath={`url(#${id}edge)`}
          />
        )}
        {body && look === 'glass' && (
          <path className="fill" d={body.path} style={{ fill: 'none' }} stroke="#fff" strokeOpacity="0.8" strokeWidth="2" />
        )}
      </svg>
      {kindOf(thing) === 'button' && <Words thing={{ ...thing, look }} color={answer?.words && 'var(--words)'} />}
    </>
  )
}

type Stops = [offset: number, color: string, opacity: number][]
const SHEEN: Record<'glass' | 'metal' | 'puffy' | 'soft', Stops> = {
  soft: [],
  puffy: [
    [0, '#fff', 0.55],
    [1, '#fff', 0],
  ],
  glass: [
    [0, '#fff', 0.62],
    [0.45, '#fff', 0.16],
    [1, '#fff', 0.34],
  ],
  // Polished metal reflects a bright sky, then a dark horizon.
  metal: [
    [0, '#fff', 0.85],
    [0.6, '#fff', 0.15],
    [0.7, '#0a0c1c', 0.4], // below the words, or it looks like it crosses them out
    [0.8, '#0a0c1c', 0.12],
    [1, '#fff', 0.55],
  ],
}

const glow = (color: string) =>
  `drop-shadow(0 0 2px ${color}) drop-shadow(0 0 9px ${color}) drop-shadow(0 0 22px ${color})`

type Frame = ReturnType<typeof frameOf>

/** Only HTML can blur what is behind it. In percentages, the shape fits at any size. */
function GlassPane({ path, frame }: { path: string; frame: Frame }) {
  const shape = pointsAlong(path)
    .map(([x, y]) => {
      const across = ((x - frame.left) / frame.width) * 100
      const down = ((y - frame.top) / frame.height) * 100
      return `${across.toFixed(2)}% ${down.toFixed(2)}%`
    })
    .join(',')
  return <span className="glass-pane" style={{ clipPath: `polygon(${shape})` }} />
}

/** A still copy of a thing, in its place on the slide. */
export function ThingCopy({ thing }: { thing: Thing }) {
  const { left, top, width, height } = placeOf(thing)
  return (
    <span className={`thing-copy thing-${kindOf(thing)}`} style={{ left, top, width, height, rotate: turnOf(thing) }}>
      <ThingLook thing={thing} small />
    </span>
  )
}

function Words({ thing, color: own, fit = 1 }: { thing: Thing; color?: string | null; fit?: number }) {
  const words = wordsStyle(thing)
  const { x, y, size } = words
  const neon = thing.look === 'neon' && !thing.solid
  const shiny = thing.solid && thing.look === 'metal' && brightness(words.color) > 0.5 // or they are lost in a reflection
  const color = own && !neon ? own : neon ? lighter(words.color, 0.72) : words.color
  const frame = frameOf(thing.strokes)
  const style: CSSProperties = {
    left: (x - frame.left) * thing.scale,
    top: (y - frame.top) * thing.scale,
    fontSize: size * thing.scale * fit,
    color,
    textShadow: neon ? `0 0 0.12em ${words.color}, 0 0 0.45em ${words.color}` : shiny ? '0 0.03em 0.12em #14161c80' : undefined,
  }
  return (
    <span className="words" style={style}>
      {thing.words}
    </span>
  )
}
