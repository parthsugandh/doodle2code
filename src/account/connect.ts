import { forgetPictures, setPictureSource } from '../studio/pictures'
import { forgetSite, here } from '../studio/save'
import type { Site } from '../studio/site'
import { Sync } from '../studio/sync'
import { cloud } from './cloud'
import { forgetFonts, shareFonts } from './fontShelf'
import { initialOf } from './initial'
import { fetchPicture, shelfOf, tidyAccount } from './shelf'

const LOOK = 15_000 // ms between looks at what your other devices did, while the app is on screen

export type Connected = {
  sync: Sync
  email: string
  initial: string // the letter on your account button
  settle: () => Promise<boolean> // gives the last changes a moment, and tells whether your account has them all
  logOut: () => Promise<void>
  downloadAll: () => Promise<Blob>
  deleteAccount: () => Promise<void>
}

/** Waits until we know who is logged in. Without internet that can take until you are back online. */
export function connect(site: Site, onLoggedOut: () => void): Promise<Connected> {
  return new Promise((resolve) => {
    let user: string | undefined
    let stop = () => {}
    cloud.auth.onAuthStateChange((event, session) => {
      if (user && (event === 'SIGNED_OUT' || (session && session.user.id !== user))) {
        stop()
        onLoggedOut()
      }
      if (user || !session) return
      user = session.user.id
      const sync = new Sync(site, user, here, shelfOf(user))
      const { email = 'your account', user_metadata: google } = session.user
      // The login code has to finish before it can answer again.
      setTimeout(() => {
        stop = keepLooking(sync, session.user.id)
        resolve({
          sync,
          email,
          initial: initialOf(google?.full_name ?? google?.name, session.user.email ?? ''),
          settle: async () => {
            await settle(sync)
            return !sync.unsent
          },
          logOut: () => logOut(sync),
          downloadAll: () => downloadAll(sync),
          deleteAccount: () => {
            stop() // or it would put back what is being deleted
            return deleteAccount(session.user.id)
          },
        })
      })
    })
  })
}

function keepLooking(sync: Sync, user: string): () => void {
  setPictureSource((name) => fetchPicture(user, name))
  const stopFonts = shareFonts(user)
  tidyAccount().catch(() => {}) // next time, then
  const look = () => void (document.visibilityState === 'visible' && sync.run())
  // Leaving the app can be the last chance to send something, and coming back the first to get it.
  const turn = () => void ((document.visibilityState === 'visible' || sync.unsent) && sync.run())
  const timer = setInterval(look, LOOK)
  document.addEventListener('visibilitychange', turn)
  addEventListener('online', look)
  return () => {
    sync.stop()
    stopFonts()
    setPictureSource(null)
    clearInterval(timer)
    document.removeEventListener('visibilitychange', turn)
    removeEventListener('online', look)
  }
}

/** Gives the last changes a moment to reach your account. */
const settle = (sync: Sync) => Promise.race([sync.run(), new Promise((done) => setTimeout(done, 4000))])

async function downloadAll(sync: Sync) {
  await settle(sync)
  const yours = await import('./yours')
  return yours.downloadAll()
}

/** Everything in your account, and then everything of yours on this device. */
async function deleteAccount(user: string) {
  const yours = await import('./yours')
  await yours.deleteAll(user)
  // The account is gone now, whatever happens here.
  const kept = await forgetSite(user).catch(() => null)
  if (kept) await Promise.allSettled([forgetPictures(kept), forgetFonts(user)])
  await cloud.auth.signOut({ scope: 'local' })
}

/** Only on this device; your other ones stay logged in. */
async function logOut(sync: Sync) {
  await settle(sync)
  await cloud.auth.signOut({ scope: 'local' })
}
