import { useId } from 'react'

// Half of each pot's outline, from the rim down the right side to the middle of the
// foot. Mirroring it makes a whole pot, the way a wheel does.
const POTS = {
  vase: {
    rim: [26, 34],
    right: 'C126 60 122 78 128 98 C140 132 176 150 176 212 C176 268 142 300 132 316',
    foot: 316,
    glaze: 'M0 0H200V196C184 206 178 186 164 200C150 216 140 190 124 204C108 220 98 196 82 208C66 218 58 196 44 206C30 216 18 198 0 204Z',
  },
  bowl: {
    rim: [88, 190],
    right: 'C188 250 160 292 130 306 L130 316',
    foot: 316,
    glaze: 'M0 0H200V240C182 250 170 234 156 244C142 256 128 236 112 246C94 258 84 238 66 248C48 258 30 238 0 246Z',
  },
  mug: {
    rim: [54, 150],
    right: 'C156 200 160 250 152 300 C150 312 142 316 134 316',
    foot: 316,
    glaze: 'M0 0H200V246C180 256 166 240 150 250C134 262 122 242 106 252C90 262 76 244 60 252C44 262 24 244 0 250Z',
  },
} as const

const GLAZES = {
  sea: ['#0f3f44', '#4f9c9a', '#1d5f63', '#0a2c31'],
  ash: ['#a9a79c', '#f4f2ea', '#d9d6ca', '#86847a'],
  rust: ['#6d2b17', '#cf7046', '#9c4526', '#4a1b0e'],
}

type Props = { shape: keyof typeof POTS; glaze: keyof typeof GLAZES; className?: string }

/** A thrown pot, drawn in code: a clay body, a dipped glaze and light from the left. */
export function Pot({ shape, glaze, className }: Props) {
  const id = useId()
  const { rim, right, foot, glaze: dip } = POTS[shape]
  const [half, top] = rim
  const side = `M${100 + half} ${top} ${right}`
  const tones = GLAZES[glaze]
  // The same line again, mirrored around x = 100, makes the left side.
  const body = `${side} L100 ${foot} L100 ${top}Z`

  return (
    <svg className={className} viewBox="0 0 200 340" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}glaze`} gradientUnits="userSpaceOnUse" x1="16" x2="184">
          <stop offset="0" stopColor={tones[0]} />
          <stop offset="0.27" stopColor={tones[1]} />
          <stop offset="0.55" stopColor={tones[2]} />
          <stop offset="1" stopColor={tones[3]} />
        </linearGradient>
        <linearGradient id={`${id}clay`} gradientUnits="userSpaceOnUse" x1="16" x2="184">
          <stop offset="0" stopColor="#8d7260" />
          <stop offset="0.27" stopColor="#d9c2ae" />
          <stop offset="0.6" stopColor="#ab8d78" />
          <stop offset="1" stopColor="#5d4638" />
        </linearGradient>
        <clipPath id={`${id}body`}>
          <path d={body} />
          <path d={body} transform="matrix(-1 0 0 1 200 0)" />
          <path d={`M99 ${top}h2V${foot}h-2z`} />
        </clipPath>
        <filter id={`${id}soft`} x="-50%" y="-200%" width="200%" height="500%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id={`${id}specks`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="4" />
          <feColorMatrix values="0 0 0 0 0.08  0 0 0 0 0.07  0 0 0 0 0.06  0 0 0 -14 5.2" />
        </filter>
      </defs>
      <ellipse cx="108" cy="318" rx="74" ry="8" fill="#1a1512" opacity="0.35" filter={`url(#${id}soft)`} />
      {shape === 'mug' && (
        <path
          d="M150 186c42-8 44 82 0 78"
          fill="none"
          stroke={`url(#${id}glaze)`}
          strokeWidth="13"
          strokeLinecap="round"
        />
      )}
      <g clipPath={`url(#${id}body)`}>
        <path d="M0 0h200v340H0z" fill={`url(#${id}clay)`} />
        <path d={dip} transform="translate(0 4)" fill="#000" opacity="0.22" />
        <path d={dip} fill={`url(#${id}glaze)`} />
        <path d="M0 0h200v340H0z" filter={`url(#${id}specks)`} opacity="0.5" />
      </g>
      <ellipse cx="100" cy={top} rx={half} ry={half * 0.17} fill={tones[1]} />
      <ellipse cx="100" cy={top + 1} rx={half * 0.93} ry={half * 0.13} fill={tones[3]} />
    </svg>
  )
}
