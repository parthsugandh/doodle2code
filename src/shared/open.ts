import { fontFrom } from '../account/fontFile'
import { PROJECT, PUBLIC_KEY } from '../account/project'
import { visitFont } from '../studio/ownFonts'
import { visitPictures } from '../studio/pictures'
import { isSite, ready, type Saved } from '../studio/saved'
import type { Site } from '../studio/site'

const KEY = /^[0-9a-f]{24}$/
const PATIENCE = 2500 // ms to wait for its own fonts; later ones still come in

type Answer = { name: string; saved: Saved; folder: string; fonts: string[] } | null
export type Shared = { name: string; site: Site }

/** The part of the link that says which website. Some apps put more behind it. */
export function keyIn(search: string): string | null {
  const [key] = search.slice(1).split(/[&=]/)
  return KEY.test(key) ? key : null
}

/** Always as anyone would, also when you are logged in yourself. */
const ask = (path: string, more?: RequestInit) =>
  fetch(PROJECT + path, { ...more, headers: { apikey: PUBLIC_KEY, 'content-type': 'application/json' } })

/** Gets the website behind a link. null when there is none, or not anymore. Fails without internet. */
export async function openShared(key: string | null): Promise<Shared | null> {
  if (!key) return null
  const answer = await ask('/rest/v1/rpc/shared_website', { method: 'POST', body: JSON.stringify({ link: key }) })
  if (!answer.ok) throw new Error('Could not open this website')
  const found = (await answer.json()) as Answer
  if (!found) return null
  const { name, saved, folder, fonts } = found
  if (!isSite(saved)) throw new Error('Made with a newer version')
  const file = async (path: string) => {
    const got = await ask(`/storage/v1/object/files/${folder}/${path}`)
    return got.ok ? got.blob() : null
  }
  visitPictures((picture) => file(`pictures/${encodeURIComponent(picture)}`))
  const letters = fonts.map(async (font) => {
    const bytes = await file(`fonts/${font}`)
    if (bytes) await visitFont(await fontFrom(font, bytes))
  })
  await Promise.race([Promise.allSettled(letters), new Promise((done) => setTimeout(done, PATIENCE))])
  return { name, site: ready(saved.site) }
}
