import { useEffect, useRef, useState } from 'react'
import { Popover } from '../draw/Popover'
import { PROBLEM } from './problem'
import { CodeIcon } from './icons'
import type { AccountView } from './useSync'

type Props = {
  anchor: DOMRect
  account: AccountView | null // null while nobody is logged in
  onCode: () => void
  onClose: () => void
}

/** Turns the link to this website on and off, and hands it to you to send. */
export function ShareCard({ anchor, account, onCode, onClose }: Props) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const key = account?.rows.find((row) => row.id === account.open)?.link

  async function turn(on: boolean) {
    setBusy(true)
    setFailed(false)
    setFailed(!(await account!.onShare(on)))
    setBusy(false)
  }

  return (
    <Popover title="Share" anchor={anchor} width={336} onClose={onClose}>
      {account ? (
        <button
          type="button"
          className="menu-row share-switch"
          role="switch"
          aria-checked={key !== undefined}
          aria-busy={busy}
          disabled={busy}
          onClick={() => void turn(key === undefined)}
        >
          Anyone with the link
          <span className="switch" />
        </button>
      ) : (
        <a className="menu-row" href="/login/">
          Log in to share this website
        </a>
      )}
      {key !== undefined && <ShareLink link={`${location.origin}/s/?${key}`} />}
      {failed && (
        <p className="note wrong" role="alert">
          {(account?.status !== 'offline' && account && PROBLEM[account.status]) ||
            'That did not work. Check your internet and try again.'}
        </p>
      )}
      <p className="note">
        {key === undefined
          ? 'They can look at your website and tap everything on it, without logging in. They can’t change it.'
          : 'They always see your latest version. Turn it off and the link stops working.'}
      </p>
      <button type="button" className="menu-row code-row" onClick={onCode}>
        <CodeIcon />
        Get the code
      </button>
    </Popover>
  )
}

const THANKS = 2000 // ms

function ShareLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), THANKS)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      field.current?.select() // then you can copy it yourself
    }
  }

  return (
    <>
      <label className="field share-link">
        <span>Link to your website</span>
        <input ref={field} readOnly value={link} onFocus={(event) => event.currentTarget.select()} />
      </label>
      <div className="share-ways">
        <button type="button" className="share-copy" aria-live="polite" onClick={() => void copy()}>
          {copied ? 'Copied' : 'Copy link'}
        </button>
        {'share' in navigator && (
          <button type="button" onClick={() => void navigator.share({ url: link }).catch(() => {})}>
            Send
          </button>
        )}
      </div>
    </>
  )
}
