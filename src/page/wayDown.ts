const NEAR_TOP = 80 // px; here the header always shows
const SLACK = 14 // px you have to go the other way, so a trembling finger changes nothing

/**
 * Remembers which way you are scrolling. Gives true on the way down, when the header can make room.
 * When the page only moves because you zoom, the header shows.
 */
export function wayDown() {
  let turn = 0 // where you last turned around
  let down = false
  return (at: number, end: number, zooms = false) => {
    const y = Math.max(0, Math.min(at, end)) // Safari bounces past both ends
    if (y < NEAR_TOP || zooms) {
      turn = y
      down = false
    } else if (down ? y > turn : y < turn) turn = y
    else if (Math.abs(y - turn) > SLACK) {
      turn = y
      down = !down
    }
    return down
  }
}
