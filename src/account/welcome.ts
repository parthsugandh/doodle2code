import { markTourDue } from '../tour/record'

const KEY = 'doodle2code.welcome'
const MOMENT = 60_000 // ms; logging in this soon after signing up is the first time

export type Welcome = { name: string; isNew: boolean }
type Person = {
  created_at?: string
  last_sign_in_at?: string
  user_metadata?: { full_name?: unknown; name?: unknown }
}

/** Your first name when Google told us, and whether this is your first time here. */
export function welcomeFor({ created_at, last_sign_in_at, user_metadata: google }: Person): Welcome {
  const full = google?.full_name ?? google?.name
  const [name = ''] = typeof full === 'string' ? full.trim().split(/\s+/) : []
  const since = Date.parse(last_sign_in_at ?? '') - Date.parse(created_at ?? '')
  return { name: name.slice(0, 30), isNew: since < MOMENT }
}

/** Leaves a note for the home page, which greets you once. */
export function leaveWelcome(welcome: Welcome) {
  // The first time you sign in, the tour begins when you first open the drawing page.
  if (welcome.isNew) markTourDue()
  try {
    sessionStorage.setItem(KEY, JSON.stringify(welcome))
  } catch {
    // Storage is turned off. You are just as welcome.
  }
}

export function takeWelcome(): Welcome | null {
  try {
    const note = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    return note ? (JSON.parse(note) as Welcome) : null
  } catch {
    return null
  }
}
