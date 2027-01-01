import { useState } from 'react'
import { ColorPicker } from '../draw/ColorPicker'
import { Popover, Segments } from '../draw/Popover'
import { BRIGHT, COLOR } from '../mosaic/shapes'
import { BUTTON_STYLES, createButton } from './buttonStyles'
import { createReady, outlineFor, READY_SHAPES, type ReadyShape } from './readyShapes'
import { createSolid, SOLIDS, type ReadySolid } from './solids'
import { Swatches } from './Swatches'
import { ThingLook } from './ThingLook'
import { placeOf, type Thing } from './things'

const USES = { button: 'Buttons', icon: 'Plain' }
const LOGO_USES = { ...USES, solid: '3D' }
type Use = keyof typeof LOGO_USES
const DRAWN = {
  square: [44, 44],
  rectangle: [76, 34],
  rounded: [76, 40],
  pill: [76, 30],
  circle: [46, 46],
  flower: [46, 46],
  star: [48, 48],
  leaf: [44, 44],
  arch: [44, 44],
  quarter: [44, 44],
  slope: [44, 44],
} as const
const ROOM = [96, 40] // a button fits in this, in the middle of its picture

type Props = {
  anchor: DOMRect
  beside: boolean
  colors: string[] // the first one is on
  palette: { presets: string[]; recent: string[] }
  forLogo?: boolean // begins with shapes that are no button, and has 3D ones too
  onPresets: (presets: string[]) => void
  onPick: (make: (slide: string, spot: [number, number]) => Thing) => void
  onClose: () => void
}

/** Ready-made buttons in every style, and plain shapes. For a logo there are shapes in 3D as well. */
export function ShapesCard({ anchor, beside, colors, palette, forLogo, onPresets, onPick, onClose }: Props) {
  const [use, setUse] = useState<Use>(forLogo ? 'icon' : 'button')
  const [color, setColor] = useState(colors[0])
  const [picking, setPicking] = useState<DOMRect | null>(null)
  // One color more than fits in the row would start a second one.
  const row = [...new Set([...colors, ...BRIGHT, COLOR.ink])].slice(0, 6)
  const choices = row.includes(color) ? row : [color, ...row.slice(0, 5)]
  return (
    <>
      <Popover title="Shapes" anchor={anchor} beside={beside} width={350} onClose={onClose}>
        <Segments label="What it is" options={forLogo ? LOGO_USES : (USES as typeof LOGO_USES)} value={use} onChange={setUse} />
        <Swatches label="Color" colors={choices} value={color} onPick={setColor} more={picking !== null} onMore={(at) => setPicking(picking ? null : at)} />
        <div className="ready-shapes">
          {use === 'solid' &&
            (Object.keys(SOLIDS) as ReadySolid[]).map((shape) => (
              <button key={shape} type="button" onClick={() => onPick((slide, spot) => createSolid(shape, color, slide, spot))}>
                <ButtonPicture thing={createSolid(shape, color, '', [0, 0])} />
                {SOLIDS[shape]}
              </button>
            ))}
          {use === 'button'
            ? BUTTON_STYLES.map((style) => (
                <button
                  key={style.name}
                  type="button"
                  aria-label={`${style.name} button`}
                  onClick={() => onPick((slide, spot) => createButton(style, color, slide, spot))}
                >
                  <ButtonPicture thing={createButton(style, color, '', [0, 0])} />
                </button>
              ))
            : use === 'icon' && (Object.keys(READY_SHAPES) as ReadyShape[]).map((shape) => {
                const [width, height] = DRAWN[shape]
                return (
                  <button
                    key={shape}
                    type="button"
                    onClick={() => onPick((slide, spot) => createReady(shape, 'icon', color, slide, spot))}
                  >
                    <svg
                      width="92"
                      height="54"
                      viewBox={`${width / 2 - 46} ${height / 2 - 27} 92 54`}
                      aria-hidden="true"
                    >
                      <path d={outlineFor(shape, width, height)} fill={color} />
                    </svg>
                    {READY_SHAPES[shape]}
                  </button>
                )
              })}
        </div>
      </Popover>
      {picking && (
        <ColorPicker
          title="Color"
          anchor={picking}
          color={color}
          presets={palette.presets}
          recent={palette.recent}
          onPick={setColor}
          onPresets={onPresets}
          onClose={() => setPicking(null)}
        />
      )}
    </>
  )
}

function ButtonPicture({ thing }: { thing: Thing }) {
  const { width, height } = placeOf(thing)
  const scale = Math.min(ROOM[0] / width, ROOM[1] / height)
  return (
    <span className="button-picture" aria-hidden="true">
      <span className="look-thing" style={{ width: width * scale, height: height * scale }}>
        <ThingLook thing={{ ...thing, scale }} />
      </span>
    </span>
  )
}
