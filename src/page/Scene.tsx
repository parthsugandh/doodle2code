import { useId, type ReactNode } from 'react'

type Point = [x: number, y: number]
const shape = (points: Point[]) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`

// The tower, seen from the street. Each face is its four corners, going round from the top left.
const LEFT: Point[] = [
  [24, 128],
  [150, 16],
  [150, 640],
  [24, 640],
]
const RIGHT: Point[] = [
  [150, 16],
  [396, 172],
  [396, 640],
  [150, 640],
]
const GLASS = ['#dfe9f3', '#b9cde0', '#8fabc6', '#64839f', '#3f5c78']

/** The panes of one face. What they mirror gets darker towards the street, with a few surprises. */
function panes([a, b, c, d]: Point[], columns: number, floors: number, shade: number): string[] {
  const tones = GLASS.map(() => '')
  const between = (from: Point, to: Point, part: number): Point => [
    from[0] + (to[0] - from[0]) * part,
    from[1] + (to[1] - from[1]) * part,
  ]
  const spot = (x: number, y: number) => between(between(a, b, x), between(d, c, x), y)
  for (let floor = 0; floor < floors; floor++) {
    for (let column = 0; column < columns; column++) {
      const [left, right] = [(column + 0.1) / columns, (column + 0.9) / columns]
      const [top, bottom] = [(floor + 0.14) / floors, (floor + 0.86) / floors]
      const surprise = ((floor * 7 + column * 11 + floor * column) % 5) / 4 - 0.5
      const tone = Math.round(shade + (floor / floors) * 2 + surprise * 1.6)
      tones[Math.max(0, Math.min(GLASS.length - 1, tone))] += shape([
        spot(left, top),
        spot(right, top),
        spot(right, bottom),
        spot(left, bottom),
      ])
    }
  }
  return tones
}

const TOWER = [
  { face: shape(LEFT), wall: '#f4f7fa', panes: panes(LEFT, 4, 16, 0) },
  { face: shape(RIGHT), wall: '#c3cfdb', panes: panes(RIGHT, 7, 16, 1.6) },
]

/** The big picture at the top of the sample website: a glass tower, drawn in code. */
export function Tower() {
  return (
    <svg viewBox="0 0 400 640" aria-hidden="true">
      {TOWER.map(({ face, wall, panes }) => (
        <g key={wall}>
          <path d={face} fill={wall} />
          {panes.map((d, i) => d && <path key={i} d={d} fill={GLASS[i]} />)}
        </g>
      ))}
    </svg>
  )
}

const STEPS = ['#d5dee7', '#c6d2de', '#b5c4d3', '#a2b5c8', '#2f5fd0']
const [WIDE, DEEP] = [42, 22]

function Steps() {
  return STEPS.map((front, i) => {
    const [x, y] = [48 + i * WIDE, 286 - i * 44]
    const [end, back] = [x + WIDE, y - 20]
    return (
      <g key={front}>
        <path d={shape([[x, y], [x + DEEP, back], [end + DEEP, back], [end, y]])} fill="#ffffff" />
        <path d={shape([[x, y], [end, y], [end, 340], [x, 340]])} fill={front} />
        {i === STEPS.length - 1 && (
          <path d={shape([[end, y], [end + DEEP, back], [end + DEEP, 340], [end, 340]])} fill="#1f4299" />
        )}
      </g>
    )
  })
}

function Arches() {
  const tones = ['#ffffff', '#d3dde7', '#a9bccf', '#6f8ca8', '#2b4560']
  return tones.map((tone, i) => {
    const round = 118 - i * 22
    return (
      <path
        key={tone}
        d={`M${166 - round + i * 5} 340V${166 + i * 8}a${round} ${round} 0 0 1 ${round * 2} 0V340Z`}
        fill={tone}
      />
    )
  })
}

/** A cube from its top corner, with light from the left. */
function Cube({ at: [x, y], blue }: { at: Point; blue?: boolean }) {
  const [w, h, tall] = [48, 27, 54]
  const [top, left, right] = blue ? ['#7ea2f5', '#2f5fd0', '#1f4299'] : ['#ffffff', '#cbd7e2', '#93a9be']
  return (
    <>
      <path
        d={shape([
          [x, y],
          [x + w, y + h],
          [x, y + 2 * h],
          [x - w, y + h],
        ])}
        fill={top}
      />
      <path
        d={shape([
          [x - w, y + h],
          [x, y + 2 * h],
          [x, y + 2 * h + tall],
          [x - w, y + h + tall],
        ])}
        fill={left}
      />
      <path
        d={shape([
          [x + w, y + h],
          [x, y + 2 * h],
          [x, y + 2 * h + tall],
          [x + w, y + h + tall],
        ])}
        fill={right}
      />
    </>
  )
}

function Blocks() {
  return (
    <>
      <Cube at={[166, 128]} />
      <Cube at={[118, 155]} />
      <Cube at={[214, 155]} />
      <Cube at={[166, 182]} />
      <Cube at={[166, 74]} blue />
    </>
  )
}

const SCENES: Record<string, () => ReactNode> = {
  steps: Steps,
  arches: Arches,
  blocks: Blocks,
}

/** A small picture of a service: simple building forms on a light wall. */
export function Scene({ of }: { of: 'steps' | 'arches' | 'blocks' }) {
  const id = useId()
  const Forms = SCENES[of]
  return (
    <svg viewBox="26 0 280 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <linearGradient id={id} x2="0.6" y2="1">
        <stop stopColor="#f3f6f9" />
        <stop offset="1" stopColor="#dbe3eb" />
      </linearGradient>
      <path d="M0 0h332v340H0z" fill={`url(#${id})`} />
      <Forms />
    </svg>
  )
}
