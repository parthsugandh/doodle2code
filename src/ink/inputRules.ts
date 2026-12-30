// After the Pencil lifts, touches still can't scroll for this long, because a
// hand usually stays on the glass between two letters.
const PALM_PAUSE_MS = 500

/**
 * Decides what each input may do: only the Pencil draws, and only fingers scroll.
 * Some tools also work with a mouse or a finger; `others` says which.
 * It knows nothing about the screen, so the rules can be tested without a browser.
 * Times are in milliseconds.
 */
export function createInputRules() {
  let penId: number | null = null
  let lastPenUp = -Infinity

  return {
    startStroke(id: number, type: string, others: string[] = []): boolean {
      if (type !== 'pen' && (penId !== null || !others.includes(type))) return false
      penId = id
      return true
    },

    isDrawing(id: number): boolean {
      return id === penId
    },

    endStroke(id: number, now: number): boolean {
      if (id !== penId) return false
      penId = null
      lastPenUp = now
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
