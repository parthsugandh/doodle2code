import { getPicture, keepPicture } from '../studio/pictures'
import type { Saved } from '../studio/saved'
import { cardName, Refused, type Shelf } from '../studio/sync'
import { cloud } from './cloud'

type Share = { key: string; is_on: boolean; short_name: string | null; picture: string | null }
type Problem = { code?: string; message: string; statusCode?: string }

/** Your websites and pictures in your account. Who can reach what is decided in supabase/migrations. */
export function shelfOf(user: string): Shelf {
  const files = cloud.storage.from('files')
  let there: Set<string> | undefined // pictures that your account has

  /** Gives false when there is no room left. */
  async function bringOne(name: string): Promise<boolean> {
    const file = await getPicture(name)
    if (!file) return true // it was already gone here
    const { error } = await files.upload(`${user}/pictures/${name}`, file, { contentType: file.type })
    if (error && isFull(error)) return false
    if (error && !isThere(error)) throw error
    return true
  }

  return {
    async list() {
      const { data } = await cloud
        .from('websites')
        .select('id, name, updated_at, logo:site->site->logo->>file, light:site->site->logo->>light, shares(key, is_on, short_name, picture)')
        .order('updated_at', { ascending: false })
        .throwOnError()
      return data.map(({ id, name, updated_at, logo, light, shares }) => {
        const share = shares as unknown as Share | null // each website has one at most
        const link = share?.is_on ? { link: share.key, short: share.short_name ?? undefined, card: share.picture ?? undefined } : {}
        return { id, name, updated: updated_at, ...link, ...(logo && { logo: { file: logo as string, light: light === 'true' } }) }
      })
    },
    async read(id) {
      const { data } = await cloud.from('websites').select('revision, site').eq('id', id).maybeSingle().throwOnError()
      return data && { revision: data.revision as number, saved: data.site as Saved }
    },
    async revision(id) {
      const { data } = await cloud.from('websites').select('revision').eq('id', id).maybeSingle().throwOnError()
      return data ? (data.revision as number) : null
    },
    async add(id, name, saved) {
      const { error } = await cloud.from('websites').insert({ id, name, site: saved })
      if (error?.code === '23505') return false
      if (error) throw refusal(error)
      return true
    },
    async change(id, revision, name, saved) {
      const { data, error } = await cloud
        .from('websites')
        .update({ name, site: saved })
        .eq('id', id)
        .eq('revision', revision)
        .select('revision')
        .maybeSingle()
      if (error) throw refusal(error)
      return data ? (data.revision as number) : null
    },
    async remove(id) {
      await cloud.from('websites').delete().eq('id', id).throwOnError()
    },
    async share(id, on) {
      await cloud.from('shares').upsert({ website: id, is_on: on }).throwOnError()
    },
    async nameLink(id, name) {
      const { error } = await cloud.from('shares').update({ short_name: name }).eq('website', id).select('website').single()
      if (error?.code === '23505' || error?.code === '23514') return false // somebody has it, or it is one of ours
      if (error) throw error
      return true
    },
    async showInChat(id, { print, file, about }) {
      const name = cardName(id, print)
      const { error } = await files.upload(`${user}/cards/${name}`, file, { contentType: file.type })
      if (error && !isThere(error)) throw error
      await cloud.from('shares').update({ picture: name, about: about ?? null }).eq('website', id).throwOnError()
    },
    async versions(id) {
      const { data } = await cloud
        .from('versions')
        .select('id, saved:saved_at, slides')
        .eq('website', id)
        .order('saved_at', { ascending: false })
        .throwOnError()
      return data
    },
    async readVersion(version) {
      const { data } = await cloud.from('versions').select('site').eq('id', version).maybeSingle().throwOnError()
      return data && (data.site as Saved)
    },
    async keepVersion(id) {
      await cloud.rpc('keep_version', { of_website: id }).throwOnError()
    },
    async bring(pictures) {
      if (pictures.size === 0) return true
      there ??= await namesIn(`${user}/pictures`)
      let fits = true
      for (const name of pictures) {
        if (there.has(name)) continue
        if (await bringOne(name)) there.add(name)
        else fits = false
      }
      // One you took away may be cleaned up. If it comes back, bring it again.
      there = new Set([...there].filter((name) => pictures.has(name)))
      return fits
    },
  }
}

const refusal = (error: Problem) =>
  error.code === '23514' || error.code === '54000' ? new Refused('big') : error.code === 'P0001' ? new Refused('many') : error
export const isThere = (error: Problem) => error.statusCode === '409' || /already exists/i.test(error.message)
export const isFull = (error: Problem) =>
  error.statusCode === '403' || error.statusCode === '413' || /row-level security/i.test(error.message)

/** The names of the files in a folder. */
export async function namesIn(folder: string): Promise<Set<string>> {
  const { data, error } = await cloud.storage.from('files').list(folder, { limit: 1000 })
  if (error) throw error
  return new Set(data.map((file) => file.name))
}

/** Gets a picture that you added on another device, and keeps it here. */
export async function fetchPicture(user: string, name: string): Promise<Blob | null> {
  const { data } = await cloud.storage.from('files').download(`${user}/pictures/${name}`)
  if (data) await keepPicture(name, data)
  return data
}

export async function tidyAccount() {
  const { data } = await cloud.rpc('unused_pictures')
  if (Array.isArray(data) && data.length > 0) await cloud.storage.from('files').remove(data)
}
