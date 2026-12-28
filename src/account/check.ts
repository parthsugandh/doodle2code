export const SHORTEST_PASSWORD = 8

/** What is wrong with an email address, in words for the person typing it, or null. */
export function emailProblem(email: string): string | null {
  const typed = email.trim()
  if (!typed) return 'Fill in your email address.'
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(typed) ? null : 'This is not a full email address, like name@example.com.'
}

/** A new password has to be long enough. For an old one, only the server knows whether it is right. */
export function passwordProblem(password: string, isNew: boolean): string | null {
  if (!password) return isNew ? 'Choose a password.' : 'Fill in your password.'
  return isNew && password.length < SHORTEST_PASSWORD ? `Use at least ${SHORTEST_PASSWORD} characters.` : null
}
