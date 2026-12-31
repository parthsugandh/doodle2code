import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ready, type Saved } from './saved'
import { addSlide, EMPTY_SITE, SAMPLE_SITE, type Site } from './site'
import { cardName, freeName, hasWork, printOf, Refused, Sync, type Aside, type ChatCard, type Here, type Link, type Row, type Shelf } from './sync'

/** An account in memory, like the real one: it gives back copies, with the parts in another order. */
class Account implements Shelf {
  links = new Map<string, boolean>()
  cards = new Map<string, string>()
  names = new Map<string, string>() // short name to website
  sites = new Map<string, { name: string; revision: number; saved: Saved; at: number }>()
  online = true
  loseAnswer = false // it arrives, but we never hear so
  clock = 0
  private check() {
    if (!this.online) throw new Error('no internet')
  }
  private answer<T>(value: T): T {
    if (!this.loseAnswer) return value
    this.loseAnswer = false
    throw new Error('lost')
  }
  async list(): Promise<Row[]> {
    this.check()
    const shortOf = (id: string) => [...this.names].find(([, website]) => website === id)?.[0]
    return [...this.sites]
      .sort(([, a], [, b]) => b.at - a.at)
      .map(([id, { name, at, saved }]) => ({ id, name, updated: String(at), ...(saved.site.logo && { logo: { file: saved.site.logo.file, light: false } }), ...(this.links.get(id) && { link: `link-${id}`, short: shortOf(id), card: this.cards.get(id) }) }))
  }
  async read(id: string) {
    this.check()
    const row = this.sites.get(id)
    return row ? { revision: row.revision, saved: shuffled(row.saved) } : null
  }
  async revision(id: string) {
    this.check()
    return this.sites.get(id)?.revision ?? null
  }
  async add(id: string, name: string, saved: Saved) {
    this.check()
    if (this.sites.has(id)) return false
    this.sites.set(id, { name, revision: 1, saved: structuredClone(saved), at: ++this.clock })
    return this.answer(true)
  }
  async change(id: string, revision: number, name: string, saved: Saved) {
    this.check()
    const row = this.sites.get(id)
    if (row?.revision !== revision) return null
    this.sites.set(id, { name, revision: revision + 1, saved: structuredClone(saved), at: ++this.clock })
    return this.answer(revision + 1)
  }
  async remove(id: string) {
    this.check()
    this.sites.delete(id)
  }
  async share(id: string, on: boolean) {
    this.check()
    if (!this.sites.has(id)) throw new Error('nothing behind the link')
    this.links.set(id, on)
  }
  async nameLink(id: string, name: string | null) {
    this.check()
    if (name && (this.names.get(name) ?? id) !== id) return false
    for (const [old, website] of this.names) if (website === id) this.names.delete(old)
    if (name) this.names.set(name, id)
    return true
  }
  async showInChat(id: string, card: ChatCard) {
    this.check()
    this.cards.set(id, cardName(id, card.print))
  }
  olds: { id: number; website: string; saved: Saved }[] = []
  async versions(id: string) {
    this.check()
    return this.olds
      .filter((old) => old.website === id)
      .map(({ id, saved }) => ({ id, saved: String(id), slides: saved.site.slides.length }))
      .reverse()
  }
  async readVersion(version: number) {
    this.check()
    const old = this.olds.find(({ id }) => id === version)
    return old ? shuffled(old.saved) : null
  }
  async keepVersion(id: string) {
    this.check()
    this.olds.push({ id: ++this.clock, website: id, saved: structuredClone(this.sites.get(id)!.saved) })
  }
  async bring() {
    this.check()
    return true
  }
}

const shuffled = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value), (_, part) =>
    part && typeof part === 'object' && !Array.isArray(part) ? Object.fromEntries(Object.entries(part).reverse()) : part,
  )

/** An iPad, a phone or a laptop. What it stored survives closing the page. */
class Device implements Here {
  site: Site = SAMPLE_SITE
  link: Link | undefined
  aside: Record<string, Aside> = {}
  keepSite = async (site: Site) => void (this.site = site)
  readLink = async () => this.link
  keepLink = async (link: Link | undefined) => void (this.link = link)
  putAside = async (user: string, work: Aside) => void (this.aside[user] = work)
  readAside = async (user: string) => this.aside[user]
  dropAside = async (user: string) => void delete this.aside[user]
  open(shelf: Shelf, user = 'jo') {
    const sync = new Sync(this.site, user, this, shelf)
    const news: string[] = []
    sync.onNews = (what) => news.push(what)
    return Object.assign(sync, { news })
  }
}

const named = (site: Site, name: string): Site => ({
  ...site,
  slides: site.slides.map((s, i) => (i === 0 ? { ...s, name } : s)),
})
const nameOf = (site: Site) => site.slides[0].name
const names = (account: Account) => [...account.sites.values()].map(({ saved }) => nameOf(saved.site)).sort()

let account: Account
let phone: Device
let ipad: Device
beforeEach(() => {
  vi.useFakeTimers()
  account = new Account()
  phone = new Device()
  ipad = new Device()
})

describe('one website on two devices', () => {
  it('shows on the iPad what you made on the phone, and back again', async () => {
    const onPhone = phone.open(account)
    await onPhone.run()
    expect(account.sites.size).toBe(0) // the untouched sample is not worth saving
    onPhone.changed(named(SAMPLE_SITE, 'Phone'))
    await vi.advanceTimersByTimeAsync(3100)
    await vi.waitFor(() => expect(onPhone.status).toBe('saved'))

    const onIpad = ipad.open(account)
    await onIpad.run()
    expect(nameOf(onIpad.site)).toBe('Phone')
    onIpad.changed(named(onIpad.site, 'iPad'))
    await onIpad.run()
    await onPhone.run()
    expect(nameOf(onPhone.site)).toBe('iPad')
    expect(onPhone.news).toEqual(['updated'])
    expect(account.sites.size).toBe(1)
    expect(nameOf(phone.site)).toBe('iPad')
  })

  it('keeps both when both changed it', async () => {
    phone.site = named(SAMPLE_SITE, 'Start')
    const onPhone = phone.open(account)
    await onPhone.run()
    const onIpad = ipad.open(account)
    await onIpad.run()
    onPhone.changed(named(onPhone.site, 'Phone'))
    onIpad.changed(named(onIpad.site, 'iPad'))
    await onPhone.run()
    await onIpad.run()
    expect(names(account)).toEqual(['Phone', 'iPad'])
    expect(nameOf(onIpad.site)).toBe('iPad') // nothing jumps away under your hand
    expect(onIpad.news).toEqual(['both'])
    expect(onIpad.status).toBe('saved')
  })

  it('never swaps the website while you are drawing', async () => {
    phone.site = named(SAMPLE_SITE, 'Start')
    const onPhone = phone.open(account)
    await onPhone.run()
    const onIpad = ipad.open(account)
    await onIpad.run()
    onPhone.changed(named(onPhone.site, 'Phone'))
    await onPhone.run()
    onIpad.busy = () => true
    await onIpad.run()
    expect(nameOf(onIpad.site)).toBe('Start')
    onIpad.busy = () => false
    await onIpad.run()
    expect(nameOf(onIpad.site)).toBe('Phone')
  })

  it('follows when you delete it on another device', async () => {
    phone.site = named(SAMPLE_SITE, 'Gone')
    const onPhone = phone.open(account)
    await onPhone.run()
    account.sites.clear()
    await onPhone.run()
    expect(onPhone.site).toBe(SAMPLE_SITE)
    expect(account.sites.size).toBe(0)
  })
})

describe('a bad connection', () => {
  it('sends your work once you are back online, also after closing the app', async () => {
    account.online = false
    const first = phone.open(account)
    first.changed(named(SAMPLE_SITE, 'Train'))
    await first.run()
    expect(first.status).toBe('offline')
    await phone.keepSite(first.site) // the app always saves here by itself
    account.online = true
    const second = phone.open(account)
    await second.run()
    expect(names(account)).toEqual(['Train'])
  })

  it('is not fooled when only the answer gets lost', async () => {
    phone.site = named(SAMPLE_SITE, 'One')
    const sync = phone.open(account)
    account.loseAnswer = true
    await sync.run()
    expect(sync.status).toBe('offline')
    await sync.run()
    expect(sync.status).toBe('saved')

    account.loseAnswer = true
    sync.changed(named(sync.site, 'Two'))
    await sync.run()
    sync.changed(named(sync.site, 'Three'))
    await sync.run()
    expect(names(account)).toEqual(['Three'])
    expect(sync.news).toEqual([])
  })

  it('does not send the same website again when your account refuses it', async () => {
    phone.site = named(SAMPLE_SITE, 'Huge')
    const sync = phone.open(account)
    const add = vi.spyOn(account, 'add').mockRejectedValue(new Refused('big'))
    await sync.run()
    await sync.run()
    expect(sync.status).toBe('big')
    expect(add).toHaveBeenCalledTimes(1)
    add.mockRestore()
    sync.changed(named(sync.site, 'Smaller'))
    await sync.run()
    expect(sync.status).toBe('saved')
  })
})

describe('work that was already here', () => {
  it('goes to your account next to what is there', async () => {
    phone.site = named(SAMPLE_SITE, 'Phone')
    await phone.open(account).run()
    ipad.site = named(SAMPLE_SITE, 'iPad')
    const onIpad = ipad.open(account)
    await onIpad.run()
    expect(names(account)).toEqual(['Phone', 'iPad'])
    expect(onIpad.news).toEqual(['added'])
    expect(onIpad.rows.map((row) => row.name)).toEqual(['My website 2', 'My website'])
  })

  it('goes on where you were after logging out and in', async () => {
    phone.site = named(SAMPLE_SITE, 'Before')
    const first = phone.open(account)
    await first.run()
    first.stop()
    await phone.keepSite(named(phone.site, 'After'))
    await phone.open(account).run()
    expect(names(account)).toEqual(['After'])
  })

  it('never ends up in the account of someone else', async () => {
    phone.site = named(SAMPLE_SITE, 'Jo')
    await phone.open(account).run()
    await phone.keepSite(named(phone.site, 'Jo, not sent'))
    const others = new Account()
    const sam = phone.open(others, 'sam')
    await sam.run()
    expect(sam.site).toBe(SAMPLE_SITE)
    expect(others.sites.size).toBe(0)
    sam.changed(named(SAMPLE_SITE, 'Sam'))
    await sam.run()
    const jo = phone.open(account)
    await jo.run()
    expect(nameOf(jo.site)).toBe('Jo, not sent')
    expect(names(account)).toEqual(['Jo, not sent'])
    expect(names(others)).toEqual(['Sam'])
  })
})

describe('more websites', () => {
  it('begins a new one, and opens the old one again', async () => {
    phone.site = named(SAMPLE_SITE, 'First')
    const sync = phone.open(account)
    await sync.run()
    const { id } = sync.link!
    expect(await sync.begin(EMPTY_SITE)).toBe(true)
    await sync.run()
    expect(account.sites.size).toBe(1)
    sync.changed(addSlide(sync.site).site)
    await sync.run()
    expect(account.sites.size).toBe(2)
    expect(await sync.open(id)).toBe(true)
    expect(nameOf(sync.site)).toBe('First')
    expect(await sync.remove(sync.rows.find((row) => row.id !== id)!.id)).toBe(true)
    expect(names(account)).toEqual(['First'])
  })

  it('stays put when what is here could not be saved', async () => {
    phone.site = named(SAMPLE_SITE, 'First')
    const sync = phone.open(account)
    await sync.run()
    account.online = false
    sync.changed(named(sync.site, 'Changed'))
    expect(await sync.begin(EMPTY_SITE)).toBe(false)
    expect(nameOf(sync.site)).toBe('Changed')
  })

  it('renames the open one, and shows that on your other device', async () => {
    phone.site = named(SAMPLE_SITE, 'First')
    const sync = phone.open(account)
    await sync.run()
    const other = ipad.open(account)
    await other.run()
    sync.changed({ ...sync.site, name: 'Corner Bakery' })
    await sync.run()
    expect(sync.rows.map((row) => row.name)).toEqual(['Corner Bakery'])
    await other.run()
    expect(other.site.name).toBe('Corner Bakery')
    expect(other.rows.map((row) => row.name)).toEqual(['Corner Bakery'])
  })

  it('renames one that is not open, and it keeps that name', async () => {
    phone.site = named(SAMPLE_SITE, 'First')
    const sync = phone.open(account)
    await sync.run()
    const id = sync.link!.id
    await sync.begin(EMPTY_SITE)
    expect(await sync.rename(id, 'Old shop')).toBe(true)
    expect(sync.rows.map((row) => row.name)).toEqual(['Old shop'])
    expect(await sync.open(id)).toBe(true)
    expect(sync.site.name).toBe('Old shop')
    sync.changed(named(sync.site, 'More'))
    await sync.run()
    expect(sync.rows.map((row) => row.name)).toEqual(['Old shop'])
    account.online = false
    expect(await sync.rename(id, 'Never')).toBe(false)
  })

  it('shows the logo of every website, and changes one that is not open', async () => {
    const logo = (file: string) => ({ file, width: 200, height: 100 })
    phone.site = named(SAMPLE_SITE, 'First')
    const sync = phone.open(account)
    await sync.run()
    const id = sync.link!.id
    sync.changed({ ...sync.site, logo: logo('one') })
    await sync.run()
    expect(sync.rows[0].logo?.file).toBe('one')
    await sync.begin(EMPTY_SITE)
    expect(await sync.putLogo(id, logo('two'))).toBe(true)
    expect(sync.site.logo).toBeUndefined()
    expect(sync.rows.find((row) => row.id === id)?.logo?.file).toBe('two')
    expect(await sync.putLogo(id, undefined)).toBe(true)
    expect(await sync.open(id)).toBe(true)
    expect(sync.site.logo).toBeUndefined()
    account.online = false
    expect(await sync.putLogo(id, logo('three'))).toBe(false)
  })

  it('deletes the open one, and shows the other', async () => {
    phone.site = named(SAMPLE_SITE, 'First')
    const sync = phone.open(account)
    await sync.run()
    await sync.begin(EMPTY_SITE)
    sync.changed(named(sync.site, 'Second'))
    await sync.run()
    sync.changed(named(sync.site, 'Second, still on its way'))
    expect(await sync.remove(sync.link!.id)).toBe(true)
    expect(nameOf(sync.site)).toBe('First')
    expect(await sync.remove(sync.link!.id)).toBe(true)
    expect(sync.site).toBe(SAMPLE_SITE)
    await vi.advanceTimersByTimeAsync(30_000)
    await sync.run()
    expect(account.sites.size).toBe(0)
    expect(sync.status).toBe('saved')
  })

  it('leaves everything as it is when deleting the open one fails', async () => {
    phone.site = named(SAMPLE_SITE, 'First')
    const sync = phone.open(account)
    await sync.run()
    account.online = false
    expect(await sync.remove(sync.link!.id)).toBe(false)
    expect(nameOf(sync.site)).toBe('First')
  })

  it('shares the open one, also when nothing was changed in it yet', async () => {
    const sync = phone.open(account)
    await sync.run()
    expect(account.sites.size).toBe(0)
    expect(await sync.share(true)).toBe(true)
    expect(sync.rows).toMatchObject([{ id: sync.link!.id, link: `link-${sync.link!.id}` }])
    expect(await sync.share(false)).toBe(true)
    expect(sync.rows[0].link).toBeUndefined()
    expect(account.sites.size).toBe(1)
  })

  it('gives the link a short name that nobody else has', async () => {
    const sync = phone.open(account)
    await sync.run()
    await sync.share(true)
    account.names.set('bakery', 'somebody else')
    expect(await sync.nameLink('bakery')).toBe('taken')
    expect(sync.rows[0].short).toBeUndefined()
    expect(await sync.nameLink('parth-bakery')).toBe('done')
    expect(sync.rows[0].short).toBe('parth-bakery')
    account.online = false
    expect(await sync.nameLink('other')).toBe('failed')
    account.online = true
    expect(await sync.nameLink(null)).toBe('done')
    expect(sync.rows[0]).toMatchObject({ link: `link-${sync.link!.id}`, short: undefined })
  })

  it('saves a new picture for chats once, and only while it is shared', async () => {
    const sync = phone.open(account)
    await sync.run()
    const card = { print: '0123456789ab', file: new Blob(['x']), about: undefined }
    await sync.showInChat(card)
    expect(account.cards.size).toBe(0)
    await sync.share(true)
    await sync.showInChat(card)
    const name = `${sync.link!.id}-0123456789ab.jpg`
    expect(sync.rows[0].card).toBe(name)
    const save = vi.spyOn(account, 'showInChat')
    await sync.showInChat(card)
    expect(save).not.toHaveBeenCalled()
    account.online = false
    await sync.showInChat({ ...card, print: 'ba9876543210' }) // does not fail
    account.online = true
    expect(sync.rows[0].card).toBe(name)
  })

  it('does not share what could not reach your account', async () => {
    phone.site = named(SAMPLE_SITE, 'First')
    const sync = phone.open(account)
    await sync.run()
    sync.changed(named(sync.site, 'Newer'))
    account.online = false
    expect(await sync.share(true)).toBe(false)
    expect(account.links.size).toBe(0)
    account.online = true
    expect(await sync.share(true)).toBe(true)
    expect(nameOf([...account.sites.values()][0].saved.site)).toBe('Newer')
  })

  it('names them apart', () => {
    expect(freeName([])).toBe('My website')
    expect(freeName([{ name: 'My website' }, { name: 'My website 3' }])).toBe('My website 2')
  })
})

it('does not take an untouched older sample for your work', () => {
  const names = ['Home', 'From the last firing', 'How we work', 'Visit the shed']
  const old = { ...SAMPLE_SITE, slides: SAMPLE_SITE.slides.map((s, i) => ({ ...s, name: names[i] })) }
  expect(hasWork(ready(old))).toBe(false)
})

it('knows your work from an untouched website, in any order', async () => {
  expect(hasWork(SAMPLE_SITE)).toBe(false)
  expect(hasWork(shuffled(EMPTY_SITE))).toBe(false)
  expect(hasWork(named(EMPTY_SITE, 'Mine'))).toBe(true)
  expect(await printOf(shuffled(SAMPLE_SITE))).toBe(await printOf(SAMPLE_SITE))
})

describe('older versions', () => {
  it('keeps how it is now, also what was not sent yet, and gives it back', async () => {
    const sync = phone.open(account)
    sync.changed(named(SAMPLE_SITE, 'Before'))
    expect(await sync.keepNow()).toBe(true)
    sync.changed(named(SAMPLE_SITE, 'After'))
    await sync.run()
    const [version] = (await sync.versions())!
    expect(version.slides).toBe(SAMPLE_SITE.slides.length)
    expect(nameOf((await sync.readVersion(version.id))!)).toBe('Before')
    expect(names(account)).toEqual(['After'])
  })

  it('says so when your account cannot be reached', async () => {
    const sync = phone.open(account)
    sync.changed(named(SAMPLE_SITE, 'Before'))
    await sync.run()
    account.online = false
    expect(await sync.keepNow()).toBe(false)
    expect(await sync.versions()).toBeNull()
    expect(await sync.readVersion(1)).toBeNull()
  })

  it('has none for a website that is not in your account yet', async () => {
    const sync = phone.open(account)
    await sync.run()
    expect(await sync.versions()).toEqual([])
  })
})
