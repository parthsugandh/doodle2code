import type { Site } from './site'

/**
 * What a link starts from: something you drew, a part that was already on a slide, or the
 * logo that floats over the whole website.
 */
export type LinkFrom = { logo: true } | { thing: number } | { slide: string; part: string; name: string }

/** Links go to a slide, or out to the web. */
export const isWeb = (goesTo: string) => /^(https?|mailto|tel):/.test(goesTo)

export function linkOf(site: Site, from: LinkFrom): string | null {
  if ('logo' in from) return site.logo ?? null
  if ('thing' in from) return site.things.find((t) => t.id === from.thing)?.goesTo ?? null
  return site.slides.find((s) => s.id === from.slide)?.links?.[from.part] ?? null
}

export function setLink(site: Site, from: LinkFrom, goesTo: string | null): Site {
  if ('logo' in from) return { ...site, logo: goesTo ?? undefined }
  if ('thing' in from) {
    return { ...site, things: site.things.map((t) => (t.id === from.thing ? { ...t, goesTo } : t)) }
  }
  return {
    ...site,
    slides: site.slides.map((s) => {
      if (s.id !== from.slide) return s
      const { [from.part]: _, ...links } = s.links ?? {}
      return { ...s, links: goesTo ? { ...links, [from.part]: goesTo } : links }
    }),
  }
}

/** Where a link goes, in words. */
export function linkName(site: Site, goesTo: string | null): string | null {
  if (!goesTo) return null
  if (isWeb(goesTo)) return goesTo.replace(/^(https?:\/\/(www\.)?|mailto:|tel:)/, '').replace(/\/$/, '')
  const slide = site.slides.find((s) => s.id === goesTo)
  return slide ? slide.name || 'Untitled' : null
}

/**
 * Reads what someone typed as a web address, an email address or a phone number, and gives
 * null for anything else. Only these are let through, so a link can never run code.
 */
export function readAddress(typed: string): string | null {
  const text = typed.trim()
  if (/^(mailto:)?[^\s@:/]+@[^\s@/]+\.[^\s@/]+$/i.test(text)) return `mailto:${text.replace(/^mailto:/i, '')}`
  const digits = text.replace(/^tel:/i, '').replace(/[\s().-]/g, '')
  if (/^\+?\d{6,15}$/.test(digits)) return `tel:${digits}`
  if (/\s/.test(text)) return null
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    return /^[^.]+(\.[^.]+)+$/.test(url.hostname) && !url.username ? url.href : null
  } catch {
    return null
  }
}
