/** The page is always laid out this wide, then scaled to fit the screen. */
export const PAGE_WIDTH = 1024
const ROUND = 20 // px on the screen, as in studio.css

/**
 * A sheet at some zoom. Scaling changes how it looks but not the room it takes up, so what is
 * around it has to be given the scaled height.
 */
export function sheetAt(full: number, tall: number, zoom: number) {
  const scale = full * zoom
  return { scale, height: `${tall * scale}px`, transform: `scale(${scale})` }
}

/**
 * Shows every slide on the desk at this zoom, straight on the page. React would go through the
 * whole app for it, and that is too slow to do for every step of a zoom.
 */
export function showAt(page: HTMLElement, zoom: number) {
  for (const cell of page.querySelectorAll<HTMLElement>('.cell')) {
    const frame = cell.querySelector<HTMLElement>('.page-frame')!
    const [full, tall] = ['--full', '--tall'].map((name) => Number(frame.style.getPropertyValue(name)))
    const { scale, height, transform } = sheetAt(full, tall, zoom)
    cell.style.width = `${zoom * 100}%`
    frame.style.height = height
    for (const part of frame.querySelectorAll<HTMLElement>('.sheet, .sheet-shadow')) part.style.transform = transform
    const ground = frame.querySelector<HTMLElement>('.canvas > .ground')
    if (ground) ground.style.borderRadius = `${ROUND / scale}px`
  }
}

/** The zoom rests, so studio.css says again how round the corners are. */
export function letGo(page: HTMLElement) {
  for (const ground of page.querySelectorAll<HTMLElement>('.canvas > .ground')) ground.style.borderRadius = ''
}
