/// <reference lib="dom" />
// vite.config.ts reads this file too, and knows nothing of web pages otherwise.

export const TILE = 150 // px, about; bigger tiles are fewer to move, which keeps it smooth
export const FULL = 'scale(1.02)' // a little too big, so no gaps show between them
export const ARRIVING = 'doodle2code.tiles' // the tiles are up: the next page takes them over just as they are

/**
 * Lays the mosaic tiles over the whole screen and gives back the cover that holds them, not yet on the page.
 * It stands alone, using nothing from outside, because the drawing page also runs a copy of it as it loads,
 * before any of its own code has arrived (see vite.config.ts). So the tiles are there from its very first frame.
 * `chance` is the same as in chance.ts, so the same tile gets the same color and shape everywhere.
 */
export function layTiles(bright: string[], ink: string, shapes: string[], size: number, start: string): HTMLElement {
  const chance = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
    return x - Math.floor(x)
  }
  const pick = (list: string[], n: number) => list[Math.floor(chance(n) * list.length)]
  const curtain = document.createElement('div')
  curtain.className = 'curtain'
  curtain.ariaHidden = 'true'
  // Never in the way of a tap, not even while it moves.
  curtain.style.cssText = 'position:fixed;inset:0;z-index:50;overflow:hidden;pointer-events:none;contain:strict'
  const columns = Math.max(4, Math.round(innerWidth / size))
  const side = innerWidth / columns
  const rows = Math.ceil(innerHeight / side)
  let html = ''
  for (let i = 0; i < columns * rows; i++) {
    const color = pick(bright, i)
    const front = pick([...bright, ink].filter((c) => c !== color), i + 500)
    const turn = Math.floor(chance(i + 900) * 4) * 90
    // Each tile is a layer of its own, so moving it is only the graphics card's work, and nothing else has to wait.
    html +=
      `<div style="position:absolute;left:${(i % columns) * side}px;top:${Math.floor(i / columns) * side}px;width:${side}px;height:${side}px;` +
      `background:${color};will-change:transform;backface-visibility:hidden;transform:${start}">` +
      `<svg viewBox="0 0 100 100" style="display:block"><path d="${pick(shapes, i + 200)}" fill="${front}" transform="rotate(${turn} 50 50)"/></svg></div>`
  }
  curtain.innerHTML = html
  return curtain
}
