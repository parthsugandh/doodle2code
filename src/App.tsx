import { useEffect, useState } from 'react'
import { wasLoggedIn } from './account/loggedIn'
import { openCurtain } from './mosaic/curtain'
import { openSite, type OpenAccount, type Opened } from './studio/save'
import type { Site } from './studio/site'
import { Studio, type Touring } from './studio/Studio'
import { makePractice } from './tour/practice'
import { isTourDue, stoppedAt, tourBegun } from './tour/record'
import { hasWork } from './studio/sync'

const PATIENCE = 4000 // ms to wait for the website in your account

let opening: Promise<Opened> | undefined
// The account part is large, so it starts to load right away, while the website on this device is read.
let connecting: Promise<typeof import('./account/connect')> | undefined
const loadConnect = () => (connecting ??= import('./account/connect'))
if (wasLoggedIn() && location.hash !== '#tutorial') void loadConnect().catch(() => {})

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

const TUTORIAL = '#tutorial' // See tutorial on the home page comes here

/** The tour runs on a practice website. Yours is only opened once it is over, so nothing can happen to it. */
const wantsTour = () => location.hash === TUTORIAL || (wasLoggedIn() && isTourDue())

export default function App() {
  const [opened, setOpened] = useState<Opened | null>(null)
  const [tour, setTour] = useState<Touring | null>(null)
  const [touring, setTouring] = useState(wantsTour)

  useEffect(() => {
    if (!touring) {
      opening ??= openAll()
      void opening.then(setOpened)
      return
    }
    tourBegun()
    let here = true
    const giveUp = () => {
      // Never a blue screen: without the practice website you get your own, as always.
      if (!here) return
      history.replaceState(null, '', location.pathname)
      if (!wasLoggedIn()) return location.assign('/')
      setTouring(false)
    }
    const late = setTimeout(giveUp, 15_000)
    void makePractice().then((practice) => {
      clearTimeout(late)
      if (!here) return
      // A reload goes on where you were, so the address keeps saying that this is the tour.
      if (location.hash !== TUTORIAL) history.replaceState(null, '', `${location.pathname}${TUTORIAL}`)
      setTour({
        practice,
        from: stoppedAt(),
        onEnd: (stopped) => {
          history.replaceState(null, '', location.pathname)
          // Without an account there is no website of your own yet: once you have seen it all, the next step is to make one.
          if (!wasLoggedIn()) return location.assign(stopped ? '/' : '/signup/')
          setTour(null)
          setTouring(false)
        },
      })
    }, () => {
      clearTimeout(late)
      giveUp()
    })
    return () => {
      here = false
      clearTimeout(late)
    }
  }, [touring])

  useEffect(() => {
    if (opened || tour) openCurtain()
  }, [opened, tour])

  if (tour) return <Studio key="tour" opened={{ site: tour.practice.site, safe: false }} tour={tour} />
  return opened && !touring && <Studio key="yours" opened={opened} />
}
