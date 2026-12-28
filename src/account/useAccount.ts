import { useEffect, useState } from 'react'

const KEY = 'doodle2code.account' // the same as in cloud.ts, which is only loaded when it is needed

function wasLoggedIn() {
  try {
    return localStorage.getItem(KEY) !== null
  } catch {
    return false // storage is turned off
  }
}

export type Account = { email: string; logOut: () => Promise<void> }

/** Who is logged in on this device. Without an account, nothing extra is loaded and no server is asked. */
export function useAccount(): Account | null {
  const [account, setAccount] = useState<Account | null>(null)
  useEffect(() => {
    if (!wasLoggedIn()) return
    let stop = () => {}
    let here = true
    void import('./cloud').then(({ cloud }) => {
      if (!here) return
      const logOut = async () => {
        await cloud.auth.signOut({ scope: 'local' }) // only here; your other devices stay logged in
      }
      const { data } = cloud.auth.onAuthStateChange((_, session) =>
        setAccount(session ? { email: session.user.email ?? 'your account', logOut } : null),
      )
      stop = () => data.subscription.unsubscribe()
    })
    return () => {
      here = false
      stop()
    }
  }, [])
  return account
}
