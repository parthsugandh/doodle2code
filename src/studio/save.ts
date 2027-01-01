import { del, get, set } from 'idb-keyval'
import { useEffect, useState } from 'react'
import type { Connected } from '../account/connect'
import { tidyPictures } from './pictures'
import { isSite, ready, VERSION, type Saved } from './saved'
import { picturesIn, SAMPLE_SITE, type Site } from './site'
import type { Aside, Here, Link } from './sync'

const KEY = 'doodle2code.site'
const LINK = 'doodle2code.link'
const ASIDE = 'doodle2code.aside'
const CALM = 500 // ms without changes before saving, so it never slows down the Pencil

/** `safe` is off when something is stored that we could not read, so we must not replace it. */
export type Opened = { site: Site; safe: boolean; account?: OpenAccount }

/** Someone was logged in here. Who, we know once the account part has loaded. */
export type OpenAccount = {
  connected: Promise<Connected>
  isOver: () => boolean
  onLoggedOut: (watcher: () => void) => () => void
}

/** Opens the website you were working on, or the sample one the first time. */
export async function openSite(): Promise<Opened> {
  try {
    const saved = await get<Saved>(KEY)
    if (!saved) return { site: SAMPLE_SITE, safe: true }
    if (!isSite(saved)) return { site: SAMPLE_SITE, safe: false }
    tidy(saved.site).catch(() => {}) // no hurry; it can wait for next time
    return { site: ready(saved.site), safe: true }
  } catch {
    return { site: SAMPLE_SITE, safe: false } // storage is turned off, for example
  }
}

/** Work that waits for someone else to log in again keeps its pictures too. */
async function tidy(site: Site) {
  await tidyPictures(new Set([...picturesIn(site), ...(await picturesAside())]))
}

async function picturesAside(): Promise<Set<string>> {
  const aside = Object.values((await get<Record<string, Aside>>(ASIDE)) ?? {})
  return new Set(aside.flatMap((work) => [...picturesIn(work.site)]))
}

let forgotten = false

let kept: Site | undefined // what this device has now, whoever saved it: the account part does it too

async function keep(site: Site) {
  const before = kept
  kept = site
  try {
    await set(KEY, { version: VERSION, site } satisfies Saved)
  } catch (problem) {
    if (kept === site) kept = before // try again with the next change
    throw problem
  }
}

/** Takes your website off this device. Gives the pictures that have to stay, for someone else's work. */
export async function forgetSite(user: string): Promise<Set<string>> {
  forgotten = true
  await here.dropAside(user)
  await Promise.all([del(KEY), del(LINK)])
  return picturesAside()
}

/** What the account part needs to keep on this device. */
export const here: Here = {
  keepSite: keep,
  readLink: () => get<Link>(LINK),
  keepLink: (link) => (link ? set(LINK, link) : del(LINK)),
  putAside: async (user, work) => set(ASIDE, { ...(await get(ASIDE)), [user]: work }),
  readAside: async (user) => (await get<Record<string, Aside>>(ASIDE))?.[user],
  dropAside: async (user) => {
    const { [user]: _, ...others } = (await get<Record<string, Aside>>(ASIDE)) ?? {}
    await set(ASIDE, others)
  },
}

/** Saves the website on this device whenever it changes. Tells whether that works, and can do it right now. */
export function useSaving({ site: opened, safe: usable }: Opened, site: Site, off = false): [works: boolean, saveNow: () => Promise<boolean>] {
  // Off is for the practice website of the tour: it never takes the place of yours.
  const safe = usable && !off
  const [works, setWorks] = useState(safe || off)

  useEffect(() => {
    const isKept = () => site === (kept ?? opened)
    if (!safe || isKept()) return
    const save = () => {
      if (isKept() || forgotten) return
      keep(site).then(
        () => setWorks(true),
        () => setWorks(false),
      )
    }
    const timer = setTimeout(save, CALM)
    // Leaving the app may be the last chance, so don't wait for the calm.
    const leave = () => document.visibilityState === 'hidden' && save()
    document.addEventListener('visibilitychange', leave)
    addEventListener('pagehide', save)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', leave)
      removeEventListener('pagehide', save)
    }
  }, [site, safe, opened])

  // Ask the browser not to clear it away when space runs low.
  useEffect(() => {
    if (safe) navigator.storage?.persist?.().catch(() => {})
  }, [safe])

  const saveNow = async () => {
    if (off) return true
    if (!safe) return false
    try {
      await keep(site)
      return true
    } catch {
      return false
    }
  }
  return [works, saveNow]
}
