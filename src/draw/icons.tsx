import type { ReactNode } from 'react'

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
export const EraserIcon = () => <Icon><path d="M14.5 4l6 6-9.5 9.5H7.5L3.5 15.5zM9 9.5l6 6" /></Icon>

export const MoreIcon = () => (
  <Icon>
    {[5, 12, 19].map((x) => (
      <circle key={x} cx={x} cy="12" r="1.3" fill="currentColor" />
    ))}
  </Icon>
)

/** The barrel shows the colour you are drawing with. */
export const PenIcon = ({ color }: { color?: string }) => (
  <Icon>
    <path d="M7 14L17.5 3.5l3 3L10 17z" fill={color ?? 'none'} />
    <path d="M7 14l-2.5 5.5L10 17" />
  </Icon>
)
export const FountainIcon = () => <Icon><path d="M4 20l3.5-9L13 8l3 3-3 5.5zM4 20l6.5-6.5M13 8l4-4.5 3.5 3.5L16 11" /></Icon>
export const BallIcon = () => <Icon><path d="M4 20l1.5-4.5L17 4l3 3L8.5 18.5zM14.5 6.5l3 3" /></Icon>
export const BrushIcon = () => <Icon><path d="M4 20c0-4 1.5-6.5 4.5-7.5l3 3C10.5 18.5 8 20 4 20zM8.5 12.5L18 3.5l2.5 2.5-9 9.5" /></Icon>
