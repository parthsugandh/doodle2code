/** The page is always laid out this wide, then scaled to fit the screen. */
export const PAGE_WIDTH = 1024

/**
 * A sheet at some zoom. Scaling changes how it looks but not the room it takes up, so what is
 * around it has to be given the scaled height.
 */
export function sheetAt(full: number, tall: number, zoom: number) {
  const scale = full * zoom
  return { scale, height: `${tall * scale}px`, transform: `scale(${scale})` }
}
