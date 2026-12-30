import { renewNames, type Site } from './site'
import { idsAfter } from './things'

export const VERSION = 1

/** A website as we store it, here and in your account. */
export type Saved = { version: number; site: Site }

export function isSite(saved: Saved) {
  return saved?.version === VERSION && saved.site?.slides?.length > 0 && Array.isArray(saved.site.things)
}

/** Gets a stored website ready to work on. */
export function ready(site: Site): Site {
  idsAfter([...site.things, ...(site.logo?.drawn ?? [])])
  // Work saved before looks existed does not say which one it has.
  return renewNames({ ...site, things: site.things.map((t) => ({ ...t, look: t.look ?? 'flat' })) })
}
