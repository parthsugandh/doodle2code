import type { ReactNode } from 'react'
import type { Pen } from './settings'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  )
}

export const BackIcon = () => <Icon><path d="M15 4l-8 8 8 8" /></Icon>
export const UndoIcon = () => <Icon><path d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 010 11H9" /></Icon>
export const RedoIcon = () => <Icon><path d="M16 5l4 4-4 4M20 9H10a5.5 5.5 0 000 11h5" /></Icon>
export const PaperIcon = () => <Icon><path d="M6 3h9l4 4v14H6zM15 3v4h4M6 12h13M6 16.5h13M10.5 7.5V21M15 9v12" /></Icon>
export const MoreIcon = () => (
  <Icon>
    {[5, 12, 19].map((x) => (
      <circle key={x} cx={x} cy="12" r="1.3" fill="currentColor" />
    ))}
  </Icon>
)

export const ShapeIcon = () => (
  <Icon>
    <circle cx="7" cy="14" r="4.5" />
    <rect x="9" y="3.5" width="8" height="8" rx="0.8" />
    <path d="M20.5 12.5v8l-6.5-4z" />
  </Icon>
)

// The tools below are drawn upright, then tilted as if held in a hand.
const TILT = 'rotate(45 12 12)'

/** A rubber in its sleeve. The sleeve turns blue when it is the chosen tool. */
export const EraserIcon = ({ active }: { active: boolean }) => (
  <Icon>
    <g transform={TILT}>
      <path
        d="M7.5 15.5h9V19a1.5 1.5 0 01-1.5 1.5H9A1.5 1.5 0 017.5 19z"
        fill={active ? '#fff' : 'none'}
        stroke={active ? '#fff' : 'currentColor'}
      />
      <path
        d="M6.8 4.5A1.5 1.5 0 018.3 3h7.4a1.5 1.5 0 011.5 1.5v11H6.8z"
        fill={active ? '#0a6cff' : 'none'}
        stroke={active ? '#0a6cff' : 'currentColor'}
      />
    </g>
  </Icon>
)

const PEN_SHAPES: Record<Pen, ReactNode> = {
  // Slim and pointed at both ends, with a ring round the middle.
  fountain: <path d="M12 1.5c2.7 2.5 3 6 3 9.5 0 4.5-1.2 8.5-3 11.5-1.8-3-3-7-3-11.5 0-3.5.3-7 3-9.5zM9 11.5h6" />,
  // A straight barrel with a clip on the side and a small tip.
  ball: <path d="M9.7 4.5A1.5 1.5 0 0111.2 3h1.6a1.5 1.5 0 011.5 1.5V18L12 21.5 9.7 18zM9.7 6.5h4.6M9.7 5H8v6" />,
  // A round barrel that narrows to a long soft tip.
  brush: <path d="M9.2 5a2.8 2.8 0 015.6 0v9.5l-1.3 3L12 22l-1.5-4.5-1.3-3zM9.2 14.5h5.6M10.5 17.5h3" />,
}

/** Each pen has its own outline. The one in use is filled with its colour. */
export const PenIcon = ({ pen, color }: { pen: Pen; color?: string }) => (
  <Icon>
    <g transform={TILT} fill={color ?? 'none'} stroke={color ? '#3d9bff' : 'currentColor'}>
      {PEN_SHAPES[pen]}
    </g>
    {color && <path d="M11 21.5h9" stroke={color} />}
  </Icon>
)
