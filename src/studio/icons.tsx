import type { ReactNode } from 'react'
import { COLOR, SHAPES } from '../mosaic/shapes'

const Icon = ({ children }: { children: ReactNode }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
)

export const UndoIcon = () => <Icon><path d="M8.5 5L4 9.5 8.5 14M4.5 9.5H14a5.5 5.5 0 010 11h-3" /></Icon>
export const RedoIcon = () => <Icon><path d="M15.5 5L20 9.5 15.5 14M19.5 9.5H10a5.5 5.5 0 000 11h3" /></Icon>
export const PlayIcon = () => <Icon><path className="solid" d="M8 5.8v12.4a.8.8 0 001.2.7l10.2-6.2a.8.8 0 000-1.4L9.2 5.1a.8.8 0 00-1.2.7z" /></Icon>
export const ShrinkIcon = () => <Icon><path d="M19 10h-5V5M5 14h5v5M14 10l6-6M10 14l-6 6" /></Icon>
export const ButtonIcon = () => (
  <Icon>
    <rect x="2.5" y="7" width="19" height="10" rx="5" />
    <path d="M8.5 12h7" />
  </Icon>
)
export const IconIcon = () => (
  <Icon>
    <path d="M12 3.5l2.5 5.3 5.8.8-4.2 4.1 1 5.8-5.1-2.8-5.1 2.8 1-5.8-4.2-4.1 5.8-.8z" />
  </Icon>
)
export const BoxIcon = () => <Icon><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /></Icon>
export const WordsIcon = () => <Icon><path d="M5 7V5h14v2M12 5v14M9.5 19h5" /></Icon>
export const AlignLeftIcon = () => <Icon><path d="M4 6h16M4 12h10M4 18h13" /></Icon>
export const AlignCenterIcon = () => <Icon><path d="M4 6h16M7 12h10M5.5 18h13" /></Icon>
export const AlignRightIcon = () => <Icon><path d="M4 6h16M10 12h10M7 18h13" /></Icon>
export const FinishIcon = () => <Icon><path d="M3 15c2.5-7 5-8.5 6.5-5.5S12 18 14.5 14 18 7 21 9" /></Icon>
export const MotionIcon = () => (
  <Icon>
    <circle cx="15" cy="12" r="5.5" />
    <path d="M2.5 9h4M4 12h2.5M2.5 15h4" />
  </Icon>
)
export const LookIcon = () => (
  <Icon>
    <path d="M11 3.5c.9 5 2.6 6.7 7.6 7.6-5 .9-6.7 2.6-7.6 7.6-.9-5-2.6-6.7-7.6-7.6 5-.9 6.7-2.6 7.6-7.6z" />
    <path d="M19 16.5V21M16.75 18.75h4.5" />
  </Icon>
)
export const WebIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17" />
  </Icon>
)
/** A circle being drawn around a link; the dot is where the Pencil is. */
export const CircleIcon = () => (
  <Icon>
    <path d="M20.7 9.7A9 9 0 1 1 18.4 5.6M9.3 14.7l5.2-5.2M10.2 9.3h4.5v4.5" />
    <circle className="pencil-dot" cx="18.4" cy="5.6" r="1.9" />
  </Icon>
)
export const AddIcon = () => <Icon><path d="M12 5v14M5 12h14" /></Icon>
/** On the folded tools when there is no Pencil: shapes from the mosaic, and room for one more. */
export const AddTool = () => (
  <svg className="add-tool" viewBox="0 0 216 216" aria-hidden="true">
    <path d={SHAPES.circle} fill={COLOR.blue} />
    <path d={SHAPES.square} fill={COLOR.rose} transform="translate(116)" />
    <path d={SHAPES.leaf} fill={COLOR.sun} transform="translate(0 116)" />
    <path className="add-tool-plus" d="M166 126v80M126 166h80" />
  </svg>
)
export const PictureIcon = () => (
  <Icon>
    <rect x="3.5" y="5" width="17" height="14" rx="3" />
    <path d="M4 16.5l4.5-4.5 4 4 3-3 4.5 4.5M15 9.5h.01" />
  </Icon>
)
export const ShapesIcon = () => <Icon><rect x="3.5" y="3.5" width="11" height="11" rx="1.5" /><path d="M17.6 9.6a5.7 5.7 0 11-8 8" /></Icon>
export const PencilIcon = () => <Icon><path d="M4.5 19.5l1-4.4L15.8 4.8a1.9 1.9 0 012.7 0l.7.7a1.9 1.9 0 010 2.7L8.9 18.5zM14 6.6l3.4 3.4" /></Icon>
/** A mark at the top left of a website. */
export const LogoIcon = () => <Icon><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><circle className="solid" cx="8.2" cy="9.2" r="1.9" /><path d="M13 9.200h4" /></Icon>
/** A curve with the points it is made of. */
export const CurveIcon = () => <Icon><path d="M4 18.500c1-8 4-11.500 8-11.500s7 3.500 8 11.500M5 7h14" /><circle className="solid" cx="12" cy="7" r="2.200" /></Icon>
export const CornerIcon = () => <Icon><path d="M4 18.500L12 7l8 11.500" /><rect className="solid" x="9.800" y="4.800" width="4.400" height="4.400" rx="0.600" /></Icon>
export const CopyIcon = () => <Icon><rect x="8.500" y="8.500" width="11.500" height="11.500" rx="2.500" /><path d="M15.500 5.500A2 2 0 0013.500 4H6.500A2.500 2.500 0 004 6.500v7a2 2 0 001.500 2" /></Icon>
export const FrontIcon = () => <Icon><path d="M12 13V4M8.500 7.300L12 3.800l3.500 3.500M7.500 11.300L4 13.300l8 4.200 8-4.200-3.500-2M4 17l8 4.200 8-4.200" /></Icon>
/** A dark or a light sheet. */
export const ContrastIcon = () => <Icon><circle cx="12" cy="12" r="8" /><path className="solid" d="M12 4a8 8 0 010 16z" /></Icon>
export const TemplateIcon = () => <Icon><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M3.5 9.5h17M10 9.5v10" /></Icon>
export const SampleIcon = () => <Icon><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M7 9h6M7 12h4M12.5 19.500l3.500-6 4.500 5" /></Icon>
export const CheckIcon = () => <Icon><path d="M5 12.500l4.500 4.500L19 7.500" /></Icon>
export const ClockIcon = () => <Icon><path d="M4 12a8 8 0 108-8 8 8 0 00-6.900 4M4.500 4v4.300h4.300M12 7.800V12l3 2" /></Icon>
export const ChevronIcon = () => <Icon><path d="M9 6l6 6-6 6" /></Icon>
export const PagesIcon = () => <Icon><rect x="3.5" y="7.500" width="14" height="12" rx="2.500" /><path d="M7 4.500h11a2.500 2.500 0 012.500 2.500v8.500" /></Icon>
export const PersonIcon = () => <Icon><circle cx="12" cy="8.500" r="4" /><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500" /></Icon>
export const LeaveIcon = () => <Icon><path d="M13.5 4.500h-6a2.500 2.500 0 00-2.500 2.500v10a2.500 2.500 0 002.500 2.500h6M10.500 12h9.500M16.500 8.500L20 12l-3.500 3.500" /></Icon>
export const DownloadIcon = () => <Icon><path d="M12 4v11M7.500 10.800L12 15.300l4.500-4.500M4.500 19.500h15" /></Icon>
export const HideIcon = () => <Icon><path d="M3 12c2.4-4 5.4-6 9-6s6.6 2 9 6c-2.4 4-5.4 6-9 6s-6.6-2-9-6zM12 9.500a2.5 2.5 0 100 5 2.5 2.5 0 000-5M4.5 4.500l15 15" /></Icon>
export const ShowIcon = () => <Icon><path d="M3 12c2.4-4 5.4-6 9-6s6.6 2 9 6c-2.4 4-5.4 6-9 6s-6.6-2-9-6zM12 9.500a2.5 2.5 0 100 5 2.5 2.5 0 000-5" /></Icon>
export const LayersIcon = () => (
  <Icon>
    <path d="M12 4l8.5 4.5L12 13 3.5 8.5zM4 13l8 4.2 8-4.2" />
  </Icon>
)
export const LinkArrowIcon = () => <Icon><path d="M4 17c1.5-6.5 6-9.5 14.5-9M14 3.8l5 4.2-4.2 5" /></Icon>
export const DeleteIcon = () => (
  <Icon>
    <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12a1.5 1.5 0 001.5 1.5h6.4a1.5 1.5 0 001.5-1.5l.8-12M10 11v5.5M14 11v5.5" />
  </Icon>
)

/**
 * The tools on the palette stand upright, tip up, and rise when you pick them. The
 * pencil's lead and band take your ink colour.
 */
const BARREL = 'M9 34q3.7-4 7.3 0 3.7-4 7.4 0 3.7-4 7.3 0v62H9z'

/** Painted all over in the colour it draws, like a real coloured pencil. */
export const PencilTool = ({ color }: { color: string }) => (
  <svg className="tool-art" viewBox="0 0 40 96" aria-hidden="true">
    <defs>
      {/* Only light and shadow, so it works on top of any paint. */}
      <linearGradient id="facets">
        <stop offset="0" stopColor="#000" stopOpacity="0.3" />
        <stop offset="0.3" stopColor="#fff" stopOpacity="0.36" />
        <stop offset="0.34" stopColor="#fff" stopOpacity="0.1" />
        <stop offset="0.68" stopColor="#000" stopOpacity="0" />
        <stop offset="0.72" stopColor="#000" stopOpacity="0.18" />
        <stop offset="1" stopColor="#000" stopOpacity="0.4" />
      </linearGradient>
      <linearGradient id="wood">
        <stop offset="0" stopColor="#d3ab7d" />
        <stop offset="0.4" stopColor="#f6dfbf" />
        <stop offset="1" stopColor="#c0946a" />
      </linearGradient>
      <linearGradient id="shine">
        <stop offset="0" stopColor="#000" stopOpacity="0.28" />
        <stop offset="0.33" stopColor="#fff" stopOpacity="0.35" />
        <stop offset="1" stopColor="#000" stopOpacity="0.32" />
      </linearGradient>
    </defs>
    <path d="M20 3L31 34H9z" fill="url(#wood)" />
    <path className="paint" d="M20 3l4.3 12.1q-4.3 2-8.6 0z" fill={color} />
    <path className="paint" d={BARREL} fill={color} />
    <path d={BARREL} fill="url(#facets)" />
    <path d="M9 53h22v5H9z" fill="#e3e6ee" />
    <path d="M9 53h22v5H9z" fill="url(#shine)" />
    {/* A thin edge, so white and pale pencils still stand out from the glass. */}
    <path className="edge" d="M20 3L9 34v62h22V34z" />
  </svg>
)

export const EraserTool = () => (
  <svg className="tool-art" viewBox="0 0 40 96" aria-hidden="true">
    <defs>
      <linearGradient id="rubber">
        <stop offset="0" stopColor="#dfe1e8" />
        <stop offset="0.35" stopColor="#fff" />
        <stop offset="1" stopColor="#c9ccd6" />
      </linearGradient>
      <linearGradient id="sleeve">
        <stop offset="0" stopColor="#1c1f29" />
        <stop offset="0.3" stopColor="#565c6e" />
        <stop offset="1" stopColor="#14161d" />
      </linearGradient>
    </defs>
    <path d="M7 24a13 13 0 0126 0v18H7z" fill="url(#rubber)" />
    <path d="M6 38h28v58H6z" fill="url(#sleeve)" />
    <path d="M6 44h28v2H6z" fill="#fff" opacity="0.35" />
  </svg>
)
const CONE = 'M20 3q1.100 0 1.600 1.500L31 38q-11 4-22 0L18.400 4.500Q18.900 3 20 3z'
/** A striped cone without a tip: this one does not draw, it picks what you put a circle around. */
export const ReshapeTool = () => (
  <svg className="tool-art" viewBox="0 0 40 96" aria-hidden="true">
    <defs>
      <linearGradient id="stripes" gradientUnits="userSpaceOnUse" x1="20" y1="4" x2="22.400" y2="8.300" spreadMethod="repeat">
        <stop offset="0.5" stopColor="#c9cdd8" />
        <stop offset="0.56" stopColor="#3a3f4d" />
        <stop offset="0.94" stopColor="#3a3f4d" />
        <stop offset="1" stopColor="#c9cdd8" />
      </linearGradient>
      <linearGradient id="round">
        <stop offset="0" stopColor="#000" stopOpacity="0.34" />
        <stop offset="0.33" stopColor="#fff" stopOpacity="0.34" />
        <stop offset="1" stopColor="#000" stopOpacity="0.38" />
      </linearGradient>
    </defs>
    <path d="M9 37.500q11 4 22 0V96H9z" fill="#3a3f4d" />
    <path d="M9 37.500q11 4 22 0V96H9z" fill="url(#round)" />
    <path d={CONE} fill="url(#stripes)" />
    <path d={CONE} fill="url(#round)" />
  </svg>
)
export const ShareIcon = () => <Icon><path d="M12 14.500V3.500M8 7.300l4-4 4 4M7.500 11H5.500v9.500h13V11h-2" /></Icon>
export const CodeIcon = () => <Icon><path d="M8.500 7.500L4 12l4.500 4.500M15.500 7.500L20 12l-4.500 4.500" /></Icon>
export const PhoneIcon = () => <Icon><path d="M8.500 3.500h7a1.500 1.500 0 011.500 1.500v14a1.500 1.500 0 01-1.500 1.500h-7A1.500 1.500 0 017 19V5a1.500 1.500 0 011.500-1.500zM11 17.500h2" /></Icon>
export const MinusIcon = () => <Icon><path d="M6 12h12" /></Icon>
export const CubeIcon = () => <Icon><path d="M12 3.500l7.500 4.250v8.500L12 20.500l-7.500-4.250v-8.500zM4.500 7.750L12 12l7.500-4.250M12 12v8.500" /></Icon>
export const TurnIcon = () => <Icon><path d="M4.500 12a7.500 7.500 0 0112.800-5.300L19.500 9M19.500 4.500V9H15M19.500 12a7.500 7.500 0 01-12.800 5.300L4.500 15M4.500 19.500V15H9" /></Icon>
export const PlusIcon = () => <Icon><path d="M6 12h12M12 6v12" /></Icon>
export const ResizeIcon = () => <Icon><path d="M7 7l10 10M7 12.500V7h5.500M17 11.500V17h-5.500" /></Icon>
export const MouseIcon = () => <Icon><path d="M12 3.500a5.500 5.500 0 015.500 5.500v6a5.500 5.500 0 01-11 0V9A5.500 5.500 0 0112 3.500zM12 7.500v3" /></Icon>
export const FingerIcon = () => <Icon><path d="M9.500 13.500V5.250a1.750 1.750 0 013.500 0v5.500l4.300 1a2.200 2.200 0 011.700 2.500l-.6 3.500a3.500 3.500 0 01-3.450 2.900h-2.700a4 4 0 01-3.100-1.500l-3.300-4.100a1.600 1.600 0 012.350-2.150z" /></Icon>
