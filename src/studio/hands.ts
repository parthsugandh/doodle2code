import { useSyncExternalStore } from 'react'

type Screen = { touch: boolean; width: number; height: number }

const SMALLEST_TABLET = 600 // px along its short side; phones are narrower

/** Whether this looks like a tablet, where a Pencil is likely. The first touch of a real one settles it. */
export function isTablet({ touch, width, height }: Screen) {
  return touch && Math.min(width, height) >= SMALLEST_TABLET
}

/** A laptop with a touch screen is still a laptop, so its mouse decides. An iPad says it is a Mac, but Macs have no touch. */
export function thisScreen(): Screen {
  const { maxTouchPoints, platform } = navigator
  const touch = maxTouchPoints > 0 && (matchMedia('(pointer: coarse)').matches || /Mac|iPad/.test(platform))
  return { touch, width: screen.width, height: screen.height }
}

/** What you would draw with here, when it is not a Pencil. */
export const hasMouse = () => matchMedia('(hover: hover) and (pointer: fine)').matches

/** The same as in studio.css. */
export const isNarrow = () => innerWidth < 600

const narrow = () => matchMedia('(width < 600px)')
const watchNarrow = (tell: () => void) => {
  const screen = narrow()
  screen.addEventListener('change', tell)
  return () => screen.removeEventListener('change', tell)
}
/** The same, for what has to change when a phone is turned. */
export const useNarrow = () => useSyncExternalStore(watchNarrow, () => narrow().matches)
