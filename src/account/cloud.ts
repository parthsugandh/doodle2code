import { createClient } from '@supabase/supabase-js'

// Both of these are public on purpose: they only say which project this is. What someone can
// reach is decided by the rules in supabase/migrations.
const PROJECT = 'https://pgkzpnoxpngxrgmxybyh.supabase.co'
const PUBLIC_KEY = 'sb_publishable_rAo_TF6LJNBaILPRmEszqQ_ycGVjaV_'

/** What a link in an email brought along. Read right away, because the client tidies it up. */
export const arrival = new URLSearchParams(location.hash.slice(1))

export const ACCOUNT_KEY = 'doodle2code.account'
export const cloud = createClient(PROJECT, PUBLIC_KEY, { auth: { storageKey: ACCOUNT_KEY } })
