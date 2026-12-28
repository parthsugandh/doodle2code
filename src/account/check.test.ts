import { describe, expect, it } from 'vitest'
import { emailProblem, passwordProblem } from './check'

describe('checking what someone typed', () => {
  it('lets real email addresses through, also with spaces around them', () => {
    for (const email of ['a@b.co', ' jo.van+web@mail.example.com ', "o'neil@example.org"]) expect(emailProblem(email)).toBeNull()
  })

  it('explains what is missing', () => {
    expect(emailProblem(' ')).toMatch(/Fill in/)
    for (const email of ['jo', 'jo@', 'jo@example', 'jo@example.', '@example.com', 'jo@a b.com']) {
      expect(emailProblem(email)).toMatch(/not a full/)
    }
  })

  it('asks for a longer password only when it is a new one', () => {
    expect(passwordProblem('short', true)).toMatch(/at least 8/)
    expect(passwordProblem('short', false)).toBeNull()
    expect(passwordProblem('long enough', true)).toBeNull()
    expect(passwordProblem('', false)).toMatch(/Fill in/)
  })
})
