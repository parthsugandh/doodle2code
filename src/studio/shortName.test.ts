import { describe, expect, it } from 'vitest'
import { asShortName, LONGEST, suggestName } from './shortName'

describe('a short name', () => {
  it('is what you type, fit for a web address', () => {
    expect(asShortName('Parth’s Bakery')).toBe('parths-bakery')
    expect(asShortName('Café & Crème!')).toBe('cafe-creme-')
    expect(asShortName('  /../ x')).toBe('x')
    expect(asShortName('नमस्ते')).toBe('')
    expect(asShortName('a'.repeat(50))).toHaveLength(LONGEST)
  })
  it('keeps the dash that you are still typing behind', () => {
    expect(asShortName('parth-')).toBe('parth-')
  })
  it('starts from the name of the website, if it has one', () => {
    expect(suggestName('Parth Bakery')).toBe('parth-bakery')
    expect(suggestName('My website 2')).toBe('')
    expect(suggestName('Hi')).toBe('')
    expect(suggestName(undefined)).toBe('')
    expect(suggestName('Internationally renowned bakery shop')).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })
  it('cannot be one of our own pages', () => {
    const [rules] = Object.values(
      import.meta.glob<string>('../../supabase/migrations/*_short_names.sql', { eager: true, query: '?raw', import: 'default' }),
    )
    const pages = Object.keys(import.meta.glob('../../*/index.html')).map((path) => path.split('/')[2])
    expect(pages).toContain('draw')
    for (const page of pages) if (page.length > 2 && page !== 'dist') expect(rules).toContain(`'${page}'`)
  })
})
