import { useCallback, useEffect, useRef, useState } from 'react'
import type { Connected } from '../account/connect'
import type { Opened } from './save'
import type { Site } from './site'
import type { ChatCard, Named, News, Row, Status, Version } from './sync'

/** Your account, as the menu shows it. */
export type AccountView = {
  email: string
  initial: string
  status: Status
  rows: Row[]
  open: string | undefined // the website on screen
  name: string | undefined // what it is called until you name it yourself
  onOpen: (id: string) => Promise<boolean>
  onBegin: (site: Site) => Promise<boolean>
  onRename: (id: string, name: string) => Promise<boolean> // one that is not on screen
  onLogo: (id: string, logo: Site['logo']) => Promise<boolean> // of one that is not on screen
  onRemove: (id: string) => Promise<boolean>
  onShare: (on: boolean) => Promise<boolean> // the one on screen
  onNameLink: (name: string | null) => Promise<Named> // the one on screen
  onShowInChat: (card: ChatCard) => Promise<void>
  onVersions: () => Promise<Version[] | null> // of the one on screen, like the next two; null when that did not work
  onReadVersion: (version: number) => Promise<Site | null>
  onKeepNow: () => Promise<boolean>
  onLeave: () => Promise<boolean> // sends the last changes, and tells whether your account has them all
  onLogOut: () => Promise<void>
  onDownload: () => Promise<Blob>
  onDelete: () => Promise<void> // the whole account
}

type Watch = { busy: boolean; onReplace: (site: Site) => void; onNews: (news: News) => void }

/** Keeps the website on screen and the one in your account the same. null while nobody is logged in. */
export function useSync({ account, site: given }: Opened, site: Site, watch: Watch): AccountView | null {
  const [connected, setConnected] = useState<Connected | null>(null)
  const [, redraw] = useState(0)
  const latest = useRef({ site, ...watch })
  useEffect(() => {
    latest.current = { site, ...watch }
  })

  useEffect(() => {
    let here = true
    account?.connected.then((now) => {
      if (!here || account.isOver()) return
      const { sync } = now
      sync.busy = () => latest.current.busy
      sync.onReplace = (next) => latest.current.onReplace(next)
      sync.onNews = (news) => latest.current.onNews(news)
      sync.onChange = () => redraw((count) => count + 1)
      if (latest.current.site !== given) sync.changed(latest.current.site)
      else if (sync.site !== given) latest.current.onReplace(sync.site)
      setConnected(now)
      void sync.run()
    })
    const stop = account?.onLoggedOut(() => setConnected(null))
    return () => {
      here = false
      stop?.()
    }
  }, [account, given])

  useEffect(() => connected?.sync.changed(site), [connected, site])

  const onOpen = useCallback((id: string) => connected!.sync.open(id), [connected])
  const onBegin = useCallback((next: Site) => connected!.sync.begin(next), [connected])
  const onRename = useCallback((id: string, name: string) => connected!.sync.rename(id, name), [connected])
  const onLogo = useCallback((id: string, logo: Site['logo']) => connected!.sync.putLogo(id, logo), [connected])
  const onRemove = useCallback((id: string) => connected!.sync.remove(id), [connected])
  const onShare = useCallback((on: boolean) => connected!.sync.share(on), [connected])
  const onNameLink = useCallback((name: string | null) => connected!.sync.nameLink(name), [connected])
  const onShowInChat = useCallback((card: ChatCard) => connected!.sync.showInChat(card), [connected])
  const onVersions = useCallback(() => connected!.sync.versions(), [connected])
  const onReadVersion = useCallback((version: number) => connected!.sync.readVersion(version), [connected])
  const onKeepNow = useCallback(() => connected!.sync.keepNow(), [connected])
  if (!connected) return null
  const { sync, email, initial, settle, logOut, downloadAll, deleteAccount } = connected
  return {
    email,
    initial,
    status: sync.status,
    rows: sync.rows,
    open: sync.link?.id,
    name: sync.link?.name,
    onOpen,
    onBegin,
    onRename,
    onLogo,
    onRemove,
    onShare,
    onNameLink,
    onShowInChat,
    onVersions,
    onReadVersion,
    onKeepNow,
    onLeave: settle,
    onLogOut: logOut,
    onDownload: downloadAll,
    onDelete: deleteAccount,
  }
}
