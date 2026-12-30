import { useEffect, useRef, useState } from 'react'
import { Popover } from '../draw/Popover'
import { ChatPreview } from './ChatPreview'
import { PROBLEM } from './problem'
import { CodeIcon } from './icons'
import { LONGEST, asShortName, SHORTEST, suggestName } from './shortName'
import type { Site } from './site'
import type { AccountView } from './useSync'

type Props = {
  anchor: DOMRect
  account: AccountView | null // null while nobody is logged in
  site: Site
  onCode: () => void
  onClose: () => void
}

/** Turns the link to this website on and off, and hands it to you to send. */
export function ShareCard({ anchor, account, site, onCode, onClose }: Props) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [naming, setNaming] = useState(false)
  const row = account?.rows.find(({ id }) => id === account.open)
  const key = row?.link

  async function turn(on: boolean) {
    setBusy(true)
    setFailed(false)
    setFailed(!(await account!.onShare(on)))
    setBusy(false)
  }

  if (naming && row && key !== undefined)
    return (
      <Popover title="Short name" anchor={anchor} width={336} overWebsite onClose={onClose}>
        <NameForm
          now={row.short}
          start={row.short ?? suggestName(row.name)}
          onName={account!.onNameLink}
          onDone={() => setNaming(false)}
        />
      </Popover>
    )

  return (
    <Popover title="Share" anchor={anchor} width={336} overWebsite onClose={onClose}>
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
      {row && key !== undefined && (
        <>
          <ShareLink key={row.short} link={`${location.origin}/${row.short ?? `s/?${key}`}`} />
          <button type="button" className="menu-row name-row" onClick={() => setNaming(true)}>
            {row.short ? 'Change the name' : 'Pick a short name'}
          </button>
          <ChatPreview site={site} title={row.name} onReady={account!.onShowInChat} />
        </>
      )}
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

type NameProps = {
  now: string | undefined
  start: string
  onName: AccountView['onNameLink']
  onDone: () => void
}

/** A short name for the link, instead of the long key. */
function NameForm({ now, start, onName, onDone }: NameProps) {
  const [typed, setTyped] = useState(start)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const name = typed.replace(/-$/, '')

  async function save(next: string | null) {
    setBusy(true)
    setProblem('')
    const named = await onName(next)
    setBusy(false)
    if (named === 'done') onDone()
    else setProblem(named === 'taken' ? 'That name is taken. Try another one.' : 'That did not work. Check your internet and try again.')
  }

  return (
    <form
      className="name-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (name === now) onDone()
        else if (name.length < SHORTEST) setProblem(`Use at least ${SHORTEST} letters or numbers.`)
        else void save(name)
      }}
    >
      <label className="field">
        The address of your website
        <span className="name-box">
          <span aria-hidden="true">doodle2code.app/</span>
          <input
            autoFocus
            value={typed}
            placeholder="your-name"
            maxLength={LONGEST}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
            aria-invalid={problem !== ''}
            onChange={(event) => {
              setTyped(asShortName(event.target.value))
              setProblem('')
            }}
          />
        </span>
      </label>
      {problem && (
        <p className="note wrong" role="alert">
          {problem}
        </p>
      )}
      <div className="share-ways">
        <button type="button" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="share-copy" aria-busy={busy} disabled={busy}>
          Save name
        </button>
      </div>
      <p className="note">
        {now
          ? 'With another name, the old one stops working. The long link keeps working.'
          : 'Anyone can guess a short name, so pick one only for a website that everybody may see.'}
      </p>
      {now && (
        <button type="button" className="menu-row name-row" disabled={busy} onClick={() => void save(null)}>
          Only use the long link
        </button>
      )}
    </form>
  )
}
