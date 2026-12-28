import { PAGE_SECTIONS } from '../page/sections'
import type { Thing } from './things'

/**
 * The website you are making. A place in it is written the way web links are: `home` is a
 * page, and `home#visit` is a part of that page.
 */
export type Page = { id: string; name: string }
export type Site = { pages: Page[]; things: Thing[] }

export const HOME = 'home'
export const NEW_SITE: Site = { pages: [{ id: HOME, name: 'Home' }], things: [] }
export const MOST_PAGES = 6

export type Place = { id: string; name: string }

/** Everywhere a button can go. */
export function placesIn(pages: Page[]): Place[] {
  return pages.flatMap((page) =>
    page.id === HOME
      ? [page, ...Object.entries(PAGE_SECTIONS).map(([id, name]) => ({ id: `${HOME}#${id}`, name }))]
      : [page],
  )
}

export function splitPlace(place: string): { page: string; section?: string } {
  const [page, section] = place.split('#')
  return { page, section }
}

export function addPage(site: Site): { site: Site; id: string } {
  const numbers = site.pages.map((p) => Number(p.id.replace('page-', '')) || 1)
  const next = Math.max(...numbers) + 1
  const page = { id: `page-${next}`, name: `Page ${next}` }
  return { site: { ...site, pages: [...site.pages, page] }, id: page.id }
}

/** Takes away a page, what you drew on it, and every link that went there. */
export function removePage({ pages, things }: Site, id: string): Site {
  return {
    pages: pages.filter((p) => p.id !== id),
    things: things
      .filter((t) => t.page !== id)
      .map((t) => (t.goesTo && splitPlace(t.goesTo).page === id ? { ...t, goesTo: null } : t)),
  }
}

export function link(site: Site, thingId: number, goesTo: string | null): Site {
  return { ...site, things: site.things.map((t) => (t.id === thingId ? { ...t, goesTo } : t)) }
}

/** The page that differs between two versions, so that undo can show you what it did. */
export function changedPage(before: Site, after: Site): string | undefined {
  const isNew = (from: Site) => (t: Thing) => !from.things.includes(t)
  return (after.things.find(isNew(before)) ?? before.things.find(isNew(after)))?.page
}
