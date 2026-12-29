/** The letter for your account: from your name with Google, or else from your email address. */
export function initialOf(name: string | undefined, email: string): string {
  const [letter = ''] = (name?.trim() || email.trim()).match(/[\p{L}\p{N}]\p{M}*/u) ?? []
  return letter.toLocaleUpperCase()
}
