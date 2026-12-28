const KEY = 'doodle2code.account' // the same as in cloud.ts, which is only loaded when it is needed

/** Without an account, nothing extra is loaded and no server is asked. */
export function wasLoggedIn() {
  try {
    return localStorage.getItem(KEY) !== null
  } catch {
    return false // storage is turned off
  }
}
