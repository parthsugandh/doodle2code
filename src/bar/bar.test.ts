import { describe, expect, it } from 'vitest'

const files = import.meta.glob<string>(['/index.html', '/*/index.html'], { query: '?raw', import: 'default', eager: true })
const read = (page: string) => files[`/${page}`]
const PAGES = ['index.html', 'about/index.html', 'privacy/index.html', 'terms/index.html', 'cookies/index.html']

const barOf = (page: string) => {
  const [, bar] = read(page).match(/<nav aria-label="Main">(.*?)<\/nav>/s) ?? []
  return [...bar.matchAll(/<a class="([^"]+)" href="([^"]+)">([^<]+)</g)].map(([, ...link]) => link.join(' | '))
}
const scriptOf = (page: string) => read(page).match(/<script>\s*\/\/ Which buttons you get.*?<\/script>/s)?.[0]

describe('the bar at the top', () => {
  it.each(PAGES)('is the same on %s', (page) => {
    const links = barOf(page)
    expect(links.filter((link) => link.includes('visitor'))).toEqual([
      'outline visitor | /login/ | Log in',
      'cta visitor | /signup/ | Sign up',
    ])
    expect(links.at(-1)).toBe('cta member | /draw/ | Start drawing')
    expect(links.every((link) => /visitor|member/.test(link))).toBe(true)
    expect(read(page)).toContain('<a href="/" aria-label="doodle2code home"')
    expect(scriptOf(page)).toBe(scriptOf('index.html'))
    expect(scriptOf(page)).toBeTruthy()
  })

  it('never sends a visitor away from the front page', () => {
    expect(read('index.html')).not.toContain('location.replace')
    expect(read('draw/index.html')).toContain("location.replace('/login/'")
  })
})
