import { EMPTY_SITE, picturesIn, SAMPLE_SITE, type Site } from './site'
import { isSite, ready, VERSION, type Saved } from './saved'

/** One of your websites, as the list in the menu shows it. */
export type Row = {
  id: string
  name: string
  updated: string
  link?: string // the end of the link that lets anyone look at it, while that is on
  short?: string // the short name that opens it too, if you picked one
  card?: string // the picture that chat apps show with the link
  logo?: { file: string; light: boolean } // of its own
}

/** How a website was at some moment. Your account keeps these by itself while you work. */
export type Version = { id: number; saved: string; slides: number }

/** Your account. Everything here can fail when there is no internet. */
export interface Shelf {
  list(): Promise<Row[]> // the latest one first
  read(id: string): Promise<{ revision: number; saved: Saved } | null>
  revision(id: string): Promise<number | null>
  add(id: string, name: string, saved: Saved): Promise<boolean> // false when it is there already
  change(id: string, revision: number, name: string, saved: Saved): Promise<number | null> // null when another device was first
  remove(id: string): Promise<void>
  share(id: string, on: boolean): Promise<void> // lets anyone with its link look at it, or stops that
  nameLink(id: string, name: string | null): Promise<boolean> // null takes it away. false when you cannot have it
  showInChat(id: string, card: ChatCard): Promise<void>
  versions(id: string): Promise<Version[]> // the latest one first
  readVersion(version: number): Promise<Saved | null>
  keepVersion(id: string): Promise<void> // how it is right now
  bring(pictures: Set<string>): Promise<boolean> // false when your account has no room for them
}

/** Which website of your account is on this device, and how it was when both were the same. */
export type Link = { user: string; id: string; name: string; revision: number; print: string; trying?: string }
export type Aside = { site: Site; link: Link }

/** This device. */
export interface Here {
  keepSite(site: Site): Promise<void>
  readLink(): Promise<Link | undefined>
  keepLink(link: Link | undefined): Promise<void>
  /** Work of someone else that is not in their account yet. It waits here until they log in again. */
  putAside(user: string, work: Aside): Promise<void>
  readAside(user: string): Promise<Aside | undefined>
  dropAside(user: string): Promise<void>
}

/** Something that trying again will not solve. */
export class Refused extends Error {
  why: 'big' | 'many'
  constructor(why: 'big' | 'many') {
    super(why)
    this.why = why
  }
}

export type Status = 'saved' | 'saving' | 'offline' | 'full' | 'big' | 'many' | 'old'
/** What chat apps show with a link. The print says how the slide was when its picture was made. */
export type ChatCard = { print: string; file: Blob; about: string | undefined }
export const cardName = (website: string, print: string) => `${website}-${print}.jpg`

export type Named = 'done' | 'taken' | 'failed'
export type News = 'updated' | 'both' | 'added'

const CALM = 3000 // ms without changes before sending, so it never gets in the way of the Pencil
const LONGEST = 20_000 // ms, however busy you are

/**
 * Keeps the website on this device and the one in your account the same. When two devices
 * changed the same website, both versions stay: the one here becomes a website of its own.
 */
export class Sync {
  site: Site
  status: Status = 'saving'
  rows: Row[] = []
  link: Link | undefined
  busy = () => false // while you are drawing or writing, nothing may be swapped under your hand
  onReplace: (site: Site) => void = () => {}
  onNews: (news: News) => void = () => {}
  onChange = () => {}
  private sent: Site | null = null // the same as in your account
  private refused: Site | null = null
  private started = false
  private stopped = false
  private running: Promise<void> | null = null
  private again = false
  private wanted = false // it has to go to your account, also when you did not change anything yet
  private timer: ReturnType<typeof setTimeout> | undefined
  private since = 0
  private readonly user: string
  private readonly here: Here
  private readonly shelf: Shelf

  constructor(site: Site, user: string, here: Here, shelf: Shelf) {
    this.site = site
    this.user = user
    this.here = here
    this.shelf = shelf
  }

  /** Is there something here that your account does not have? */
  get unsent() {
    return this.link ? this.site !== this.sent : this.wanted || hasWork(this.site)
  }

  /** Call this with every change. It is sent after a calm moment. */
  changed(site: Site) {
    if (site === this.site) return
    this.site = site
    if (this.stopped) return
    if (this.unsent) this.say('saving')
    const now = Date.now()
    if (!this.timer) this.since = now
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.run(), Math.max(0, Math.min(CALM, this.since + LONGEST - now)))
  }

  stop() {
    this.stopped = true
    clearTimeout(this.timer)
  }

  /** Compares with your account now, and sends or fetches what is needed. One at a time. */
  run(): Promise<void> {
    if (this.stopped) return Promise.resolve()
    clearTimeout(this.timer)
    this.timer = undefined
    this.again = true
    this.running ??= this.rounds().finally(() => (this.running = null))
    return this.running
  }

  private async rounds() {
    while (this.again && !this.stopped) {
      this.again = false
      try {
        if (!this.started) await this.start()
        const full = await this.round()
        if (this.status === 'old') return
        if (this.site !== this.refused) this.say(this.unsent ? 'saving' : full ? 'full' : 'saved')
      } catch (problem) {
        if (problem instanceof Refused) {
          this.refused = this.site
          this.say(problem.why)
        } else this.say('offline')
        return // the next change, or the next look, tries again
      }
    }
  }

  private async start() {
    this.link = await this.here.readLink().catch(() => undefined)
    if (this.link && this.link.user !== this.user) {
      const { site, link } = this
      if ((await printOf(site)) !== link.print) await this.here.putAside(link.user, { site, link })
      const mine = await this.here.readAside(this.user)
      if (mine) {
        await this.replace(ready(mine.site), mine.link, false)
        await this.here.dropAside(this.user)
      } else if (!(await this.openLatest(true))) await this.replace(SAMPLE_SITE, undefined)
    } else if (this.link) {
      if ((await printOf(this.site)) === this.link.print) this.sent = this.site
      // Another device may have tidied away a picture that is still in use here.
      await this.shelf.bring(picturesIn(this.site))
    } else if (hasWork(this.site)) {
      if ((await this.refresh()).length > 0) this.onNews('added')
    } else await this.openLatest(true)
    this.started = true
    await this.refresh()
  }

  /** Gives true when some pictures did not fit. */
  private async round(): Promise<boolean> {
    const { site, link } = this
    if (this.unsent) return site === this.refused ? false : this.send(site, link ?? (await this.newLink()))
    if (!link) return false
    const revision = await this.shelf.revision(link.id)
    if (revision === link.revision) return this.status === 'full'
    if (revision === null) {
      // You deleted it on another device.
      if (this.busy() || this.site !== site) return false
      const opened = await this.openLatest()
      if (!opened && this.site === site) await this.replace(SAMPLE_SITE, undefined)
    } else if (await this.fetch(link.id)) this.onNews('updated')
    await this.refresh()
    return false
  }

  private async newLink(): Promise<Link> {
    const rows = await this.refresh()
    return { user: this.user, id: crypto.randomUUID(), name: freeName(rows), revision: 0, print: '' }
  }

  private async send(site: Site, link: Link): Promise<boolean> {
    // Started while it is still the newest, so that it can never replace something newer here.
    const kept = this.here.keepSite(site).catch(() => {})
    const saved: Saved = { version: VERSION, site }
    const name = site.name ?? link.name
    const print = await printOf(site)
    const fits = await this.shelf.bring(picturesIn(site))
    await kept
    await this.keep({ ...link, trying: print })
    const revision =
      link.revision > 0
        ? await this.shelf.change(link.id, link.revision, name, saved)
        : (await this.shelf.add(link.id, name, saved))
          ? 1
          : null
    if (revision !== null) {
      const isNew = link.revision === 0
      this.sent = site
      await this.keep({ user: link.user, id: link.id, name: link.name, revision, print })
      const row = this.rows.find(({ id }) => id === link.id)
      if (isNew || (row && (row.name !== name || row.logo?.file !== site.logo?.file))) await this.refresh()
    } else await this.compare(site, link, print)
    if (this.unsent) this.again = true
    return !fits
  }

  /** Another device was first. Or it was us, and the answer got lost on the way. */
  private async compare(site: Site, link: Link, print: string) {
    const there = await this.shelf.read(link.id)
    this.again = true
    if (!there) {
      await this.keep(undefined)
      return
    }
    if (!isSite(there.saved)) return this.say('old')
    const theirs = await printOf(ready(there.saved.site))
    if (theirs === print) this.sent = site
    if ([print, link.print, link.trying].includes(theirs)) {
      await this.keep({ user: link.user, id: link.id, name: link.name, revision: there.revision, print: theirs })
      return
    }
    // Really two versions. The one here goes on as a website of its own.
    await this.keep(await this.newLink())
    this.onNews('both')
  }

  private async fetch(id: string, asked = false): Promise<boolean> {
    const before = this.site
    const there = await this.shelf.read(id)
    if (!there) return false
    if (!isSite(there.saved)) {
      this.say('old')
      return false
    }
    const site = ready(there.saved.site)
    const print = await printOf(site)
    if (this.site !== before || (!asked && this.busy())) return false // look again later
    const name = this.rows.find((row) => row.id === id)?.name ?? ''
    await this.replace(site, { user: this.user, id, name, revision: there.revision, print })
    return true
  }

  private async openLatest(asked = false): Promise<boolean> {
    const [latest] = await this.refresh()
    return latest ? this.fetch(latest.id, asked) : false
  }

  private async replace(site: Site, link: Link | undefined, same = true) {
    this.site = site
    this.wanted = false
    this.sent = same ? site : null
    this.onReplace(site)
    // The website first: should it stop halfway, the old link only means that we compare once more.
    await this.here.keepSite(site).catch(() => {})
    await this.keep(link)
  }

  private async keep(link: Link | undefined) {
    this.link = link
    await this.here.keepLink(link).catch(() => {})
  }

  private async refresh() {
    this.rows = await this.shelf.list()
    this.onChange()
    return this.rows
  }

  private say(status: Status) {
    if (status === this.status) return
    this.status = status
    this.onChange()
  }

  /** First makes sure that what is here is safe in your account. */
  private async isSafe() {
    await this.run()
    return this.started && !this.unsent && this.status !== 'offline'
  }

  async open(id: string): Promise<boolean> {
    if (!(await this.isSafe())) return false
    const opened = await this.fetch(id, true).catch(() => false)
    if (opened) this.say('saved')
    this.onChange()
    return opened
  }

  /** Begins another website. It goes to your account with your first change. */
  async begin(site: Site): Promise<boolean> {
    if (!(await this.isSafe())) return false
    await this.replace(site, undefined)
    this.onChange()
    return true
  }

  /** Gives a website that is not open here another name. */
  rename(id: string, name: string): Promise<boolean> {
    return this.changeOther(id, name, { name })
  }

  /** Gives a website that is not open here another logo, or takes it away. */
  putLogo(id: string, logo: Site['logo']): Promise<boolean> {
    return this.changeOther(id, this.rows.find((row) => row.id === id)?.name ?? '', { logo })
  }

  private async changeOther(id: string, name: string, part: Partial<Site>): Promise<boolean> {
    try {
      const there = await this.shelf.read(id)
      if (!there || !isSite(there.saved)) return false
      const saved = { ...there.saved, site: { ...there.saved.site, ...part } }
      if (part.logo && !(await this.shelf.bring(picturesIn(saved.site)))) return false
      const done = (await this.shelf.change(id, there.revision, name, saved)) !== null
      await this.refresh()
      return done
    } catch {
      return false
    }
  }

  /** Turns the link to the website that is open here on or off. The same link comes back every time. */
  async share(on: boolean): Promise<boolean> {
    try {
      if (on) {
        this.wanted = true
        if (!(await this.isSafe())) return false // or there would be nothing behind the link
      }
      if (!this.link) return false
      await this.shelf.share(this.link.id, on)
      await this.refresh()
      return true
    } catch {
      return false
    }
  }

  /** Gives the link of the website that is open here a short name, or takes it away. */
  async nameLink(name: string | null): Promise<Named> {
    try {
      if (!this.link) return 'failed'
      if (!(await this.shelf.nameLink(this.link.id, name))) return 'taken'
      await this.refresh()
      return 'done'
    } catch {
      return 'failed'
    }
  }

  /** Saves what chat apps show with the link of the website that is open here, unless they have it already. */
  async showInChat(card: ChatCard) {
    const row = this.rows.find(({ id }) => id === this.link?.id)
    if (!row?.link || row.card === cardName(row.id, card.print)) return
    try {
      await this.shelf.showInChat(row.id, card)
      await this.refresh()
    } catch {
      // It is only a picture, and the next time you open Share it is tried again.
    }
  }

  /** How the website that is open here was before. null when your account cannot be reached. */
  async versions(): Promise<Version[] | null> {
    try {
      return this.link ? await this.shelf.versions(this.link.id) : []
    } catch {
      return null
    }
  }

  async readVersion(version: number): Promise<Site | null> {
    const saved = await this.shelf.readVersion(version).catch(() => null)
    return saved && isSite(saved) ? ready(saved.site) : null
  }

  /** Makes sure that how it is now stays, for just before you go back to an older version. */
  async keepNow(): Promise<boolean> {
    try {
      if (!(await this.isSafe()) || !this.link) return false
      await this.shelf.keepVersion(this.link.id)
      return true
    } catch {
      return false
    }
  }

  /** Deletes a website. If it is the one open here, your latest other one takes its place. */
  async remove(id: string): Promise<boolean> {
    try {
      const isOpen = id === this.link?.id
      if (isOpen) await this.run() // or it could still be on its way, and come back
      await this.shelf.remove(id)
      if (isOpen) await this.replace(SAMPLE_SITE, undefined)
      if (!isOpen || !(await this.openLatest(true))) await this.refresh()
      if (isOpen) this.say('saved')
      this.onChange()
      return true
    } catch {
      return false
    }
  }
}

/** Does this website have anything of yours in it? */
export function hasWork(site: Site) {
  const text = inOrder(site)
  return text !== inOrder(SAMPLE_SITE) && text !== inOrder(EMPTY_SITE)
}

export function freeName(rows: Pick<Row, 'name'>[]) {
  const names = new Set(rows.map((row) => row.name))
  if (!names.has('My website')) return 'My website'
  let number = 2
  while (names.has(`My website ${number}`)) number += 1
  return `My website ${number}`
}

/** The same website always gives the same text, also after the database put its parts in another order. */
function inOrder(value: unknown): string {
  return JSON.stringify(value, (_, part) =>
    part && typeof part === 'object' && !Array.isArray(part)
      ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
      : part,
  )
}

/** A short text that is different for every website. */
export async function printOf(site: Site): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(inOrder(site)))
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
