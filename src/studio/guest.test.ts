import { describe, expect, it } from 'vitest'
import { GUEST_PAGE, isGuestVisit } from './guest'

describe('isGuestVisit', () => {
  it('is a guest visit on the guest page', () => {
    expect(isGuestVisit(new URL(GUEST_PAGE, 'https://doodle2code.app').search)).toBe(true)
    expect(isGuestVisit('?guest=')).toBe(true)
  })

  it('is not one anywhere else', () => {
    expect(isGuestVisit('')).toBe(false)
    expect(isGuestVisit('?g=1')).toBe(false)
  })

  it('gives someone who is logged in their own work', () => {
    expect(isGuestVisit('?guest', true)).toBe(false)
  })
})
