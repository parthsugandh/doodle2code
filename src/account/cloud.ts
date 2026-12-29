import { createClient } from '@supabase/supabase-js'
import { PROJECT, PUBLIC_KEY } from './project'

/** What a link in an email, or Google, brought along. Read right away, because the client tidies it up. */
export const arrival = new URLSearchParams(location.hash.slice(1) || location.search)

export const ACCOUNT_KEY = 'doodle2code.account'
export const cloud = createClient(PROJECT, PUBLIC_KEY, { auth: { storageKey: ACCOUNT_KEY } })

/** Google can be switched on and off in Supabase. While it is off, going there ends on a page of code. */
export async function hasGoogle(): Promise<boolean> {
  const answer = await fetch(`${PROJECT}/auth/v1/settings`, { headers: { apikey: PUBLIC_KEY } })
  const { external } = (await answer.json()) as { external?: { google?: boolean } }
  return external?.google === true
}
