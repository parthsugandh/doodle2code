import { get, set } from 'idb-keyval'
import { useEffect, useRef, useState } from 'react'
import { tidyPictures } from './pictures'
import { picturesIn, renewNames, SAMPLE_SITE, type Site } from './site'
import { idsAfter } from './things'

const KEY = 'doodle2code.site'
const VERSION = 1
const CALM = 500 // ms without changes before saving, so it never slows down the Pencil

type Saved = { version: number; site: Site }

/** `safe` is off when something is stored that we could not read, so we must not replace it. */
export type Opened = { site: Site; safe: boolean }

/** Opens the website you were working on, or the sample one the first time. */
export async function openSite(): Promise<Opened> {
  try {
    const saved = await get<Saved>(KEY)
    if (!saved) return { site: SAMPLE_SITE, safe: true }
    if (!isSite(saved)) return { site: SAMPLE_SITE, safe: false }
    idsAfter(saved.site.things)
    tidyPictures(picturesIn(saved.site)).catch(() => {}) // no hurry; it can wait for next time
    // Work saved before looks existed does not say which one it has.
    const things = saved.site.things.map((t) => ({ ...t, look: t.look ?? 'flat' }))
    return { site: renewNames({ ...saved.site, things }), safe: true }
  } catch {
    return { site: SAMPLE_SITE, safe: false } // storage is turned off, for example
  }
}

export function isSite(saved: Saved) {
  return saved.version === VERSION && saved.site?.slides?.length > 0 && Array.isArray(saved.site.things)
}

/** Saves the website on this device whenever it changes. Tells whether that works. */
export function useSaving({ site: opened, safe }: Opened, site: Site): boolean {
  const saved = useRef(opened)
  const [works, setWorks] = useState(safe)

  useEffect(() => {
    if (!safe || site === saved.current) return
    const save = () => {
      if (site === saved.current) return
      const before = saved.current
      saved.current = site
      set(KEY, { version: VERSION, site } satisfies Saved).then(
        () => setWorks(true),
        () => {
          // Try again with the next change.
          if (saved.current === site) saved.current = before
          setWorks(false)
        },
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
  }, [site, safe])

  // Ask the browser not to clear it away when space runs low.
  useEffect(() => {
    if (safe) navigator.storage?.persist?.().catch(() => {})
  }, [safe])

  return works
}
