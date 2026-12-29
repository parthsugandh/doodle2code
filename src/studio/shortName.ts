import { slug } from '../code/names'

// The database checks these too, and that nobody else has the name. See supabase/migrations.
export const SHORTEST = 3
export const LONGEST = 30

/** What you type, as it can be in a web address: "Parth's Bakery" becomes "parths-bakery". */
export function asShortName(typed: string) {
  return typed
    .normalize('NFKD')
    .replace(/[\u0300-\u036f’']/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, LONGEST)
}

/** A name to begin with, from what the website is called. Nothing when you did not name it yourself. */
export function suggestName(website: string | undefined) {
  const name = website && !/^My website/.test(website) ? slug(website) : ''
  return name.length < SHORTEST ? '' : name.slice(0, LONGEST).replace(/-$/, '')
}
