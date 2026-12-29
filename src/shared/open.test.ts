import { afterEach, describe, expect, it, vi } from 'vitest'
import { SAMPLE_SITE } from '../studio/site'
import { keyIn, openShared } from './open'

const KEY = '0123456789abcdef01234567'

describe('the link', () => {
  it('says which website, whatever an app puts behind it', () => {
    expect(keyIn(`?${KEY}`)).toBe(KEY)
    expect(keyIn(`?${KEY}=`)).toBe(KEY)
    expect(keyIn(`?${KEY}&utm_source=chat`)).toBe(KEY)
  })
  it('is nothing when a part is missing', () => {
    for (const search of ['', '?', '?0123', `?x=${KEY}`, `?${KEY}00`, '?../../etc']) expect(keyIn(search)).toBe(null)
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
