import { useEffect, useState } from 'react'
import { wasLoggedIn } from './account/loggedIn'
import { hangCurtain, openCurtain } from './mosaic/curtain'
import { isGuestVisit } from './studio/guest'
import { fontsAsGuest } from './studio/ownFonts'
import { pictureAsGuest } from './studio/pictures'
import { openSite, type OpenAccount, type Opened } from './studio/save'
import { SAMPLE_SITE, type Site } from './studio/site'
import { Studio } from './studio/Studio'
import { hasWork } from './studio/sync'

const PATIENCE = 2000 // ms to wait for the website in your account; after that it comes in as soon as it is there

let opening: Promise<Opened> | undefined

// A guest gets the sample website, and nothing on this device is read or written: not even someone else's work.
const guest = isGuestVisit(location.search, wasLoggedIn())
if (guest) {
  pictureAsGuest()
  fontsAsGuest()
  opening = Promise.resolve({ site: SAMPLE_SITE, safe: false })
}
// The account part is large, so it starts to load right away, while the website on this device is read.
let connecting: Promise<typeof import('./account/connect')> | undefined
const loadConnect = () => (connecting ??= import('./account/connect'))
if (wasLoggedIn()) void loadConnect().catch(() => {})
// Someone who is logged in and came by the guest address simply gets their own work, at the usual address.
if (wasLoggedIn() && isGuestVisit(location.search)) history.replaceState(null, '', location.pathname + location.hash)

/** Opens the website on this device. When there is nothing here yet, it first looks in your account. */
async function openAll(): Promise<Opened> {
  const opened = await openSite()
  if (!opened.safe || !wasLoggedIn()) return opened
  const account = openAccount(opened.site)
  if (hasWork(opened.site)) return { ...opened, account }
  const first = account.connected.then(async ({ sync }) => {
    await sync.run()
    return sync.site
  })
  const late = new Promise<Site>((resolve) => setTimeout(() => resolve(opened.site), PATIENCE))
  const site = await Promise.race([first, late]).catch(() => opened.site)
  return { ...opened, site, account }
}

function openAccount(site: Site): OpenAccount {
  const watchers = new Set<() => void>()
  let over = false
  const connected = loadConnect().then(({ connect }) =>
    connect(site, () => {
      over = true
      watchers.forEach((watcher) => watcher())
    }),
  )
  return {
    connected,
    isOver: () => over,
    onLoggedOut: (watcher) => {
      watchers.add(watcher)
      return () => void watchers.delete(watcher)
    },
  }
}

// It begins right away, not once React is ready, so the blue screen is up as short as it can be.
queueMicrotask(() => {
  opening ??= openAll()
  // While it opens, the blue is already the moving mosaic, instead of a plain blue wait.
  hangCurtain()
})

export default function App() {
  const [opened, setOpened] = useState<Opened | null>(null)

  useEffect(() => {
    opening ??= openAll()
    void opening.then(setOpened)
  }, [])

  useEffect(() => {
    if (opened) openCurtain()
  }, [opened])

  return opened && <Studio opened={opened} guest={guest} />
}
