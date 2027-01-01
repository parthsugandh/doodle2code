import { afterEach, describe, expect, it, vi } from 'vitest'
import { SAMPLE_SITE } from '../studio/site'
import { isShareLink, linkIn, openShared } from './open'

const KEY = '0123456789abcdef01234567'

describe('the link', () => {
  const inKey = (search: string) => linkIn({ pathname: '/s/', search })
  const inPath = (pathname: string, search = '') => linkIn({ pathname, search })

  it('says which website, whatever an app puts behind it', () => {
    expect(inKey(`?${KEY}`)).toBe(KEY)
    expect(inKey(`?${KEY}=`)).toBe(KEY)
    expect(inKey(`?${KEY}&utm_source=chat`)).toBe(KEY)
  })
  it('can be a short name, in any case', () => {
    expect(inPath('/parth-bakery')).toBe('parth-bakery')
    expect(inPath('/Parth-Bakery/')).toBe('parth-bakery')
    expect(inPath('/parth-bakery', '?utm_source=chat')).toBe('parth-bakery')
  })
  it('is nothing when a part is missing', () => {
    for (const search of ['', '?', '?0123', `?x=${KEY}`, `?${KEY}00`, '?../../etc']) expect(inKey(search)).toBe(null)
    for (const path of ['/', '/ab', '/a/b', '/parth%20bakery']) expect(inPath(path)).toBe(null)
  })
  it('is known from a mistyped address, unless it is a short name', () => {
    const isLink = (pathname: string, search = '') => isShareLink({ pathname }, linkIn({ pathname, search }))
    expect(isLink('/s/', `?${KEY}`)).toBe(true)
    expect(isLink('/s/')).toBe(true) // a part is missing
    expect(isLink(`/${KEY}`)).toBe(true)
    for (const path of ['/abuot', '/pricing/', '/parth-bakery']) expect(isLink(path)).toBe(false)
  })
})

describe('opening it', () => {
  afterEach(() => vi.unstubAllGlobals())
  const answer = (value: unknown, ok = true) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(value), { status: ok ? 200 : 500 })))

  it('gives the website', async () => {
    answer({ name: 'Bakery', saved: { version: 1, site: SAMPLE_SITE }, folder: 'x', fonts: [] })
    const shared = await openShared(KEY)
    expect(shared?.name).toBe('Bakery')
    expect(shared?.site.slides).toHaveLength(SAMPLE_SITE.slides.length)
  })
  it('gives null when it is turned off, and does not even ask without a link', async () => {
    answer(null)
    expect(await openShared(KEY)).toBe(null)
    vi.mocked(fetch).mockClear()
    expect(await openShared(null)).toBe(null)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('fails when the server does not answer, or this page is too old', async () => {
    answer('oops', false)
    await expect(openShared(KEY)).rejects.toThrow()
    answer({ name: 'New', saved: { version: 99, site: {} }, folder: 'x', fonts: [] })
    await expect(openShared(KEY)).rejects.toThrow()
  })
})
