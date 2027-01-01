// After the Pencil lifts, touches still can't scroll for this long, because a
// hand usually stays on the glass between two letters.
const PALM_PAUSE_MS = 500
/** A second finger this soon after the first means that you want to scroll, not draw. */
export const TOGETHER_MS = 300

/**
 * Decides what each input may do: only the Pencil draws, and only fingers scroll.
 * A mouse or a finger can draw too; `others` says which may. The Pencil always goes before them.
 * It knows nothing about the screen, so the rules can be tested without a browser.
 * Times are in milliseconds.
 */
export function createInputRules() {
  let penId: number | null = null // what is drawing now, which can also be a finger or the mouse
  let drawsWith = ''
  let began = 0
  let lastPenUp = -Infinity

  return {
    startStroke(id: number, type: string, others: string[] = [], now = Infinity): boolean {
      if (type !== 'pen') {
        const isPalm = type === 'touch' && now - lastPenUp < PALM_PAUSE_MS
        if ((penId !== null && penId !== id) || isPalm || !others.includes(type)) return false
      }
      penId = id
      drawsWith = type
      began = now
      return true
    },

    isDrawing(id: number): boolean {
      return id === penId
    },

    endStroke(id: number, now: number): boolean {
      if (id !== penId) return false
      penId = null
      if (drawsWith === 'pen') lastPenUp = now
      return true
    },

    /** Whether the stroke a finger just began was the first half of scrolling. Then it does not count. */
    isScrolling(fingers: number, now: number): boolean {
      if (penId === null || drawsWith !== 'touch' || fingers < 2 || now - began > TOGETHER_MS) return false
      penId = null
      return true
    },

    blocksScroll(touches: ArrayLike<object>, now: number): boolean {
      const palmLikely = penId !== null || now - lastPenUp < PALM_PAUSE_MS
      return palmLikely || Array.from(touches).some(isPencil)
    },
  }
}

/**
 * Safari says what touched the glass: 'stylus' for the Pencil, 'direct' for skin.
 * It is Safari's own addition, so check that it exists before reading it.
 */
function isPencil(touch: object) {
  return 'touchType' in touch && touch.touchType === 'stylus'
}
