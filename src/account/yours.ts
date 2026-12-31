import type { User } from '@supabase/supabase-js'
import { plain } from '../studio/saveFile'
import { zip, type Entry } from '../studio/zip'
import { cloud } from './cloud'
import { keyOfFile } from './fontFile'
import { namesIn } from './shelf'

const FOLDERS = ['pictures', 'fonts', 'cards'] as const
const AT_ONCE = 6 // downloads

const ENDINGS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
  'image/webp': '.webp',
}

const ABOUT = `Everything Doodle2Code keeps in your account.

account.json   who you are to us
websites       each website you made, with every slide, word and drawing
older versions how your websites were before, one for each
pictures       the photos you added; a website mentions them by these names
fonts          the fonts you added
link pictures  what chat apps show when you send the link of a website
`

/** What a font file is, by how it begins. */
export function fontEnding([a, b, c, d]: Uint8Array): string {
  const start = String.fromCharCode(a, b, c, d)
  return { OTTO: '.otf', wOFF: '.woff', wOF2: '.woff2' }[start] ?? '.ttf'
}

const text = (name: string, words: string): Entry => ({ name, bytes: new TextEncoder().encode(words) })

/** Everything in your account, in one zip. */
export async function downloadAll(): Promise<Blob> {
  const { data, error } = await cloud.auth.getUser()
  if (error) throw error
  const { user } = data
  const { data: websites } = await cloud
    .from('websites')
    .select('id, name, site, created_at, updated_at, shares(key, short_name, about, is_on, created_at)')
    .order('created_at')
    .throwOnError()
  return zip([
    text('read me.txt', ABOUT),
    text('account.json', JSON.stringify(aboutYou(user), null, 2)),
    ...websites.map((website, i) => text(`websites/${i + 1} ${plain(website.name)}.json`, JSON.stringify(website, null, 2))),
    ...(await olderOf(websites)),
    ...(await filesOf(user.id)),
  ])
}

/** One at a time, because together they can be large. */
async function olderOf(websites: { id: string; name: string }[]): Promise<Entry[]> {
  const entries: Entry[] = []
  for (const [i, { id, name }] of websites.entries()) {
    const { data } = await cloud
      .from('versions')
      .select('saved_at, site')
      .eq('website', id)
      .order('saved_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .throwOnError()
    if (data) entries.push(text(`older versions/${i + 1} ${plain(name)}.json`, JSON.stringify(data, null, 2)))
  }
  return entries
}

const aboutYou = (user: User) => ({
  email: user.email,
  created: user.created_at,
  lastLogin: user.last_sign_in_at,
  logsInWith: user.identities?.map(({ provider }) => provider),
  fromGoogle: user.user_metadata, // your name and photo, when you log in with Google
})

async function filesOf(user: string): Promise<Entry[]> {
  const todo: { path: string; name: (type: string, bytes: Uint8Array) => string }[] = []
  for (const name of await namesIn(`${user}/pictures`)) {
    todo.push({ path: `${user}/pictures/${name}`, name: (type) => `pictures/${name}${ENDINGS[type] ?? ''}` })
  }
  for (const name of await namesIn(`${user}/cards`)) {
    todo.push({ path: `${user}/cards/${name}`, name: () => `link pictures/${name}` })
  }
  for (const name of await namesIn(`${user}/fonts`)) {
    const [family, weight, slant] = keyOfFile(name).split('|')
    const title = plain([family, weight, slant === 'italic' ? slant : ''].join(' '))
    todo.push({ path: `${user}/fonts/${name}`, name: (_, bytes) => `fonts/${title}${fontEnding(bytes)}` })
  }
  const files: Entry[] = []
  const work = async () => {
    for (let next = todo.pop(); next; next = todo.pop()) {
      const { data, error } = await cloud.storage.from('files').download(next.path)
      if (error) throw error
      const bytes = new Uint8Array(await data.arrayBuffer())
      files.push({ name: next.name(data.type, bytes), bytes })
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  return files.sort((a, b) => a.name.localeCompare(b.name))
}

/** Your files first, because the server only deletes an account that has none left. Websites go with the account. */
export async function deleteAll(user: string) {
  for (const folder of FOLDERS) {
    const names = await namesIn(`${user}/${folder}`)
    if (names.size === 0) continue
    const { error } = await cloud.storage.from('files').remove([...names].map((name) => `${user}/${folder}/${name}`))
    if (error) throw error
  }
  await cloud.rpc('delete_account').throwOnError()
}
