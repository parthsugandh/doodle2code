import { describe, expect, it } from 'vitest'
import rules from '../../vercel.json'
import { linkOf, pageFor, PROJECT, PUBLIC_KEY } from '../../api/card'
import * as project from '../account/project'

const KEY = '0123456789abcdef01234567'
const HOME = 'https://www.doodle2code.app'
const link = (path: string) => linkOf(new URL(path, HOME))

describe('the card of a link', () => {
  it('uses the same project as the app', () => {
    expect([PROJECT, PUBLIC_KEY]).toEqual([project.PROJECT, project.PUBLIC_KEY])
  })
  it('knows which website, however the server says it', () => {
    expect(link('/api/card?link=parth-bakery')).toBe('parth-bakery')
    expect(link('/Parth-Bakery/?utm_source=x')).toBe('parth-bakery')
    expect(link(`/s/?${KEY}`)).toBe(KEY)
    expect(link(`/api/card?${KEY}=&utm_source=x`)).toBe(KEY)
    expect(link(`/api/card?link=${KEY}&picture=1.jpg`)).toBe(KEY)
    for (const path of ['/s/', '/api/card', '/api/card?link=../x', '/a%20b']) expect(link(path)).toBe(null)
  })
  it('shows the name, what it is about and its picture', () => {
    const page = pageFor(HOME, 'bakery', { name: 'Bakery', about: 'Fresh bread, every morning', picture: 'u/cards/w-0123456789ab.jpg' })
    expect(page).toContain('property="og:title" content="Bakery"')
    expect(page).toContain('property="og:description" content="Fresh bread, every morning"')
    expect(page).toContain(`content="${HOME}/api/card?link=bakery&amp;picture=0123456789ab.jpg"`)
    expect(page).toContain(`property="og:url" content="${HOME}/bakery"`)
  })
  it('has our own picture until there is one, and when nothing is shared', () => {
    expect(pageFor(HOME, KEY, { name: 'Bakery', about: null, picture: null })).toContain(`content="${HOME}/share.jpg"`)
    const closed = pageFor(HOME, 'secret', null)
    expect(closed).toContain('A website made with Doodle2Code')
    expect(closed).not.toContain('secret')
  })
  it('keeps a name from becoming code', () => {
    const page = pageFor(HOME, 'x-y', { name: '"><script>alert(1)</script>', about: null, picture: null })
    expect(page).not.toContain('<script')
  })
})

describe('who gets the card', () => {
  const bots = new RegExp(`^${rules.rewrites[0].has![0].value}$`)
  it('are chat apps', () => {
    for (const app of [
      'WhatsApp/2.23.20.0 A',
      'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0',
      'TelegramBot (like TwitterBot)',
      'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
      'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
      'LinkedInBot/1.0 (compatible; Mozilla/5.0)',
    ])
      expect(app).toMatch(bots)
  })
  it('are not people', () => {
    for (const person of [
      'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0 [FBAN/FBIOS;FBAV/400.0]',
    ])
      expect(person).not.toMatch(bots)
  })
})
