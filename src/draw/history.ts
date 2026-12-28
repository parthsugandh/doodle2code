/**
 * Everything drawn, plus how it looked before each change. Lists are never changed in
 * place, so keeping the old ones costs little: they share the strokes they have in common.
 */
export type History<T> = {
  past: T[][]
  present: T[]
  future: T[][]
  lastChange?: string // what the newest step was, if later changes may be folded into it
}

export function emptyHistory<T>(): History<T> {
  return { past: [], present: [], future: [] }
}

/**
 * Adds a step. Dragging a slider makes many small changes; give them all the same
 * `change` name and they count as one step to undo.
 */
export function record<T>(history: History<T>, present: T[], change?: string): History<T> {
  if (present === history.present) return history
  if (change && change === history.lastChange) return { ...history, present, future: [] }
  return { past: [...history.past, history.present], present, future: [], lastChange: change }
}

export function undo<T>(history: History<T>): History<T> {
  const previous = history.past.at(-1)
  if (!previous) return history
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  }
}

export function redo<T>(history: History<T>): History<T> {
  const [next, ...future] = history.future
  if (!next) return history
  return { past: [...history.past, history.present], present: next, future }
}
