const KEY = 'doodle2code.tutorial'

/** Whether the tour waits for someone, and where they stopped it. Only on this device. */
type Record = { due?: boolean; at?: string }

function read(): Record {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record
  } catch {
    return {}
  }
}

function write(record: Record) {
  try {
    if (!record.due && !record.at) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify(record))
  } catch {
    // Storage is turned off. The tour still works; it just can't go on later.
  }
}

/** Set once, when someone signs in for the very first time. Nobody else ever gets the tour by itself. */
export function markTourDue() {
  write({ ...read(), due: true })
}

export const isTourDue = () => read().due === true

/** The tour has begun, so it never begins by itself again. */
export function tourBegun() {
  write({ ...read(), due: false })
}

/** The step to go on at, when you come back. */
export const stoppedAt = () => read().at ?? null

export function keepStop(at: string | null) {
  write({ ...read(), at: at ?? undefined })
}
