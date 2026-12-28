import { BRIGHT, SHAPE_NAMES, SHAPES } from './shapes'

const PIECES = 12

/** Small shapes fly out from the edge of something you drew, the moment it becomes real. */
export function burst(around: DOMRect, color: string) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const layer = document.createElement('div')
  layer.ariaHidden = 'true'
  layer.className = 'burst'
  layer.style.cssText = 'position:fixed;inset:0;z-index:20;pointer-events:none;overflow:hidden'
  const [x, y] = [around.left + around.width / 2, around.top + around.height / 2]
  const flights = Array.from({ length: PIECES }, (_, i) => {
    const angle = ((i + Math.random() * 0.7) / PIECES) * 2 * Math.PI
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
    const size = 14 + Math.random() * 16
    const far = 44 + Math.random() * 60
    const piece = document.createElement('div')
    piece.style.cssText = `position:absolute;left:${x + (dx * around.width) / 2 - size / 2}px;top:${y + (dy * around.height) / 2 - size / 2}px;width:${size}px;height:${size}px`
    const fill = i % 3 ? BRIGHT[i % BRIGHT.length] : color
    piece.innerHTML = `<svg viewBox="0 0 100 100" style="display:block"><path d="${SHAPES[SHAPE_NAMES[(i * 3) % SHAPE_NAMES.length]]}" fill="${fill}"/></svg>`
    layer.append(piece)
    const turn = (Math.random() - 0.5) * 500
    return piece.animate(
      [
        { transform: 'scale(0)' },
        { transform: `translate(${dx * far}px,${dy * far}px) rotate(${turn * 0.7}deg) scale(1)`, offset: 0.45 },
        { transform: `translate(${dx * far * 1.15}px,${dy * far * 1.15 + 26}px) rotate(${turn}deg) scale(0)` },
      ],
      { duration: 620 + Math.random() * 260, easing: 'cubic-bezier(.15,.8,.4,1)', fill: 'both' },
    ).finished
  })
  document.body.append(layer)
  void Promise.allSettled(flights).then(() => layer.remove())
}
