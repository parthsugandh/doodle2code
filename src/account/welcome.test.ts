import { expect, it } from 'vitest'
import { welcomeFor } from './welcome'

const created_at = '2026-01-01T10:00:00Z'

it('greets you by your first name, when Google told us', () => {
  const welcome = (user_metadata: object) => welcomeFor({ created_at, user_metadata }).name
  expect(welcome({ full_name: ' Sam  Example ' })).toBe('Sam')
  expect(welcome({ name: 'Jo' })).toBe('Jo')
  expect(welcome({})).toBe('')
  expect(welcome({ full_name: 7 })).toBe('')
})

it('knows your first time from a later one', () => {
  const isNew = (last_sign_in_at?: string) => welcomeFor({ created_at, last_sign_in_at }).isNew
  expect(isNew('2026-01-01T10:00:02Z')).toBe(true)
  expect(isNew('2026-01-02T10:00:00Z')).toBe(false)
  expect(isNew(undefined)).toBe(false)
})
