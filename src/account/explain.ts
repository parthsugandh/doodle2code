type Failure = { code?: string; status?: number; name?: string }

const REASONS: Record<string, string> = {
  invalid_credentials: 'That email address and password don’t belong together. Check both, or reset your password.',
  email_not_confirmed: 'First open the link in the email we sent you when you signed up.',
  email_address_not_authorized: 'We can’t send emails to this address yet. During the preview, only the maker’s own address works.',
  email_address_invalid: 'We can’t send emails to this address. Try another one.',
  over_email_send_rate_limit: 'Too many emails were sent just now. Try again in an hour.',
  over_request_rate_limit: 'That was a lot of tries. Wait a few minutes and try again.',
  weak_password: 'This password is too easy to guess. Try a longer one.',
  same_password: 'This is the password you already have. Choose a new one.',
  access_denied: 'You didn’t finish with Google. Try again, or use your email address.',
  bad_oauth_state: 'That took too long. Try again with Google.',
  bad_oauth_callback: 'That didn’t work. Try again with Google.',
  signup_disabled: 'Signing up is closed at the moment.',
  user_banned: 'This account is blocked.',
  otp_expired: 'This link is too old, or it was used before. Ask for a new one.',
  session_not_found: 'You were logged out. Ask for a new link and try again.',
}

/** What went wrong, in words that say what to do next. */
export function explain({ code, status, name }: Failure): string {
  if (code && REASONS[code]) return REASONS[code]
  if (name === 'AuthRetryableFetchError' || status === 0) return 'We can’t reach the server. Check your internet and try again.'
  if (name === 'AuthSessionMissingError') return REASONS.session_not_found
  return 'Something went wrong on our side. Try again in a moment.'
}
