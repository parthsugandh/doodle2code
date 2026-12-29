import { del, get, keys, set } from 'idb-keyval'
import { dropFont, keepFont, keptFonts, onFontsChange, openOwnFonts, type Kept } from '../studio/ownFonts'
import { cloud } from './cloud'
import { isFull, isThere, namesIn } from './shelf'

/** File names in your account can only have plain letters, and names of fonts can have any. */
export const fileOf = (key: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(key)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
export const keyOfFile = (file: string) =>
  new TextDecoder().decode(
    Uint8Array.from(atob(file.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0)),
  )

/** What to do so that both have the same fonts. `known` were in both the last time. */
export function compareFonts(here: Set<string>, there: Set<string>, known: Set<string>) {
  const only = (a: Set<string>, b: Set<string>) => [...a].filter((key) => !b.has(key))
  return {
    send: only(here, there).filter((key) => !known.has(key)),
    fetch: only(there, here).filter((key) => !known.has(key)),
    dropHere: only(here, there).filter((key) => known.has(key)),
    dropThere: only(there, here).filter((key) => known.has(key)),
  }
}

const KNOWN = 'doodle2code.fonts.' // and then whose

/**
 * Fonts of someone else who was logged in here must not end up in your account. They are safe
 * in theirs, so they leave this device, and come back when that person logs in again.
 */
async function clearOthers(mine: string) {
  const known = new Set(await get<string[]>(mine))
  for (const list of await keys<string>()) {
    if (typeof list !== 'string' || !list.startsWith(KNOWN) || list === mine) continue
    for (const key of (await get<string[]>(list)) ?? []) if (!known.has(key)) await dropFont(key)
    await del(list)
  }
}

/** Takes your fonts off this device. */
export async function forgetFonts(user: string) {
  for (const key of (await get<string[]>(KNOWN + user)) ?? []) await dropFont(key)
  await del(KNOWN + user)
}

/** Keeps your own fonts the same in your account and on this device. Gives a way to stop. */
export function shareFonts(user: string): () => void {
  const files = cloud.storage.from('files')
  const folder = `${user}/fonts`
  const mine = KNOWN + user
  let running: Promise<void> | undefined
  let again = false
  let stopped = false

  async function compare() {
    await openOwnFonts()
    await clearOthers(mine)
    const kept = new Map((await keptFonts()).map((font) => [font.key, font]))
    const there = new Set([...(await namesIn(folder))].map(keyOfFile))
    const known = new Set(await get<string[]>(mine))
    const todo = compareFonts(new Set(kept.keys()), there, known)
    const remember = (key: string, both: boolean) => {
      if (both) known.add(key)
      else known.delete(key)
      return set(mine, [...known])
    }
    for (const key of there) if (kept.has(key) && !known.has(key)) await remember(key, true)
    for (const key of todo.send) {
      const { error } = await files.upload(`${folder}/${fileOf(key)}`, new Blob([kept.get(key)!.bytes]), {
        contentType: 'application/octet-stream',
      })
      if (error && isFull(error)) continue
      if (error && !isThere(error)) throw error
      await remember(key, true)
    }
    for (const key of todo.fetch) {
      const { data, error } = await files.download(`${folder}/${fileOf(key)}`)
      if (error) throw error
      const [family, weight, slant] = key.split('|')
      const font: Kept = { family, weight, italic: slant === 'italic', bytes: await data.arrayBuffer() }
      if (await keepFont(font)) await remember(key, true)
    }
    for (const key of todo.dropHere) {
      await dropFont(key)
      await remember(key, false)
    }
    if (todo.dropThere.length > 0) {
      const { error } = await files.remove(todo.dropThere.map((key) => `${folder}/${fileOf(key)}`))
      if (error) throw error
      for (const key of todo.dropThere) await remember(key, false)
    }
  }

  function run() {
    again = true
    running ??= (async () => {
      while (again && !stopped) {
        again = false
        await compare().catch(() => {}) // without internet; the next change or visit tries again
      }
    })().finally(() => (running = undefined))
  }

  run()
  const quiet = onFontsChange(run)
  addEventListener('online', run)
  return () => {
    stopped = true
    quiet()
    removeEventListener('online', run)
  }
}
