/**
 * Your work, plus how it looked before each change. Nothing is ever changed in place, so
 * keeping the old versions costs little: they share everything they have in common.
 */
export type History<T> = {
  past: T[]
  present: T
  future: T[]
  lastChange?: string // what the newest step was, if later changes may be folded into it
}

export function newHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] }
}

/**
 * Adds a step. Dragging a slider makes many small changes; give them all the same
 * `change` name and they count as one step to undo.
 */
export function record<T>(history: History<T>, present: T, change?: string): History<T> {
  if (present === history.present) return history
  if (change && change === history.lastChange) return { ...history, present, future: [] }
  return { past: [...history.past, history.present], present, future: [], lastChange: change }
}

export function undo<T>(history: History<T>): History<T> {
  if (history.past.length === 0) return history
  const previous = history.past[history.past.length - 1]
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  }
}

export function redo<T>(history: History<T>): History<T> {
  if (history.future.length === 0) return history
  const [next, ...future] = history.future
  return { past: [...history.past, history.present], present: next, future }
}
