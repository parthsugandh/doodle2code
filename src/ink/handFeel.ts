const QUICK = 2.4 // px per ms; a fast line
const [THICK, THIN] = [0.66, 0.36] // how hard it seems to press when it hardly moves, and when it is fast
const SOFTEN = 0.18 // how much each spot changes it, so that a line never gets thick or thin at once

/**
 * A mouse and a finger do not say how hard they press. Real ink gets thinner the faster you go,
 * so this makes up the pressure from the speed. Without it every line would look like a cable.
 */
export function createHandFeel() {
  let last: { x: number; y: number; time: number } | null = null
  let pressure = (THICK + THIN) / 2
  return (x: number, y: number, time: number) => {
    if (last && time > last.time) {
      const speed = Math.hypot(x - last.x, y - last.y) / (time - last.time)
      const wanted = THICK - (THICK - THIN) * Math.min(1, speed / QUICK)
      pressure += (wanted - pressure) * SOFTEN
    }
    last = { x, y, time }
    return pressure
  }
}
