import { describe, expect, it } from 'vitest'
import { addPage, changedPage, link, NEW_SITE, placesIn, removePage, splitPlace } from './site'
import { createThing } from './things'

const button = createThing([], 'smooth')

describe('the website', () => {
  const two = addPage({ ...NEW_SITE, things: [button] })

  it('gives every new page its own address', () => {
    expect(two.id).toBe('page-2')
    const three = addPage(two.site)
    expect(three.id).toBe('page-3')
    expect(addPage(removePage(three.site, 'page-2')).id).toBe('page-4')
  })

  it('lists pages and parts of the first page', () => {
    const ids = placesIn(two.site.pages).map((p) => p.id)
    expect(ids).toContain('home#visit')
    expect(ids).toContain('page-2')
    expect(splitPlace('home#visit')).toEqual({ page: 'home', section: 'visit' })
  })

  it('takes links away together with the page they went to', () => {
    const linked = link(two.site, button.id, 'page-2')
    expect(linked.things[0].goesTo).toBe('page-2')
    expect(removePage(linked, 'page-2').things[0].goesTo).toBeNull()
    expect(removePage(link(two.site, button.id, 'home#visit'), 'page-2').things[0].goesTo).toBe('home#visit')
  })

  it('knows which page changed', () => {
    expect(changedPage(two.site, link(two.site, button.id, 'page-2'))).toBe('home')
    expect(changedPage(two.site, two.site)).toBeUndefined()
  })
})
