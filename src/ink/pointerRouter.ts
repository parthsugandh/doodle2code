/** The parts of a browser pointer event that these rules need. */
export type PointerInfo = {
  id: number
  type: string // 'pen', 'touch' or 'mouse'
  y: number
}

export type PointerAction =
  | { do: 'draw' }
  | { do: 'finish' }
  | { do: 'scroll'; by: number }
  | { do: 'ignore' }

// A finger must travel this many pixels before the page scrolls,
// so a hand resting on the glass doesn't nudge it.
const SCROLL_START = 8

const IGNORE: PointerAction = { do: 'ignore' }

/**
 * Decides what each pointer may do: the Pencil draws, one finger scrolls,
 * and everything else is ignored. It knows nothing about the screen, so the
 * rules can be tested without a browser.
 */
export function createPointerRouter() {
  let penId: number | null = null
  let finger: { id: number; y: number; scrolling: boolean } | null = null

  return {
    down(p: PointerInfo): PointerAction {
      if (p.type === 'pen') {
        penId = p.id
        // Any touch already on the glass is probably the palm. Forgetting it
        // means it can't scroll again until it is lifted and put back down.
        finger = null
        return { do: 'draw' }
      }
      if (p.type === 'touch' && penId === null && finger === null) {
        finger = { id: p.id, y: p.y, scrolling: false }
      }
      return IGNORE
    },

    move(p: PointerInfo): PointerAction {
      if (p.id === penId) return { do: 'draw' }
      if (p.id !== finger?.id) return IGNORE

      const by = finger.y - p.y
      if (!finger.scrolling && Math.abs(by) < SCROLL_START) return IGNORE
      finger.scrolling = true
      finger.y = p.y
      return { do: 'scroll', by }
    },

    up(p: PointerInfo): PointerAction {
      if (p.id === penId) {
        penId = null
        return { do: 'finish' }
      }
      if (p.id === finger?.id) finger = null
      return IGNORE
    },
  }
}
