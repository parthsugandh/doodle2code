/**
 * Trying the drawing page as a guest: no account, and nothing is kept, on this device or anywhere else.
 * It is the address /draw/?guest. Someone who is logged in here always gets their own work instead.
 */
export const GUEST_PAGE = '/draw/?guest'

export function isGuestVisit(search = location.search, loggedIn = false) {
  return !loggedIn && new URLSearchParams(search).has('guest')
}
