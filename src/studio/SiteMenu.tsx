import { useState } from 'react'
import { Popover } from '../draw/Popover'
import type { Row, Status } from './sync'
import type { AccountView } from './useSync'

type Props = {
  anchor: DOMRect
  saving: boolean
  account: AccountView | null // null while nobody is logged in
  pageButtons: boolean // shown in the finished website
  onPageButtons: (shown: boolean) => void
  draws: boolean
  onDraws: (draws: boolean) => void
  onLinkLogo: () => void // where you cannot circle it with a Pencil
  onOpen: (id: string) => void // another website from your account
  onEmpty: () => void
  onSample: () => void
  onClose: () => void
}

const STATUS: Record<Status, string> = {
  saved: 'Saved to your account.',
  saving: 'Saving to your account…',
  offline: 'Saved on this device. It goes to your account when you’re back online.',
  full: 'Saved, but not all your pictures fit in your account. Those only show on this device.',
  big: 'This website is too big for your account. It is only saved on this device.',
  many: 'Your account is full. Delete a website you no longer need to save this one.',
  old: 'This website was made with a newer version. Reload the page to go on.',
}

/** Behind the logo: whether your work is safe, your other websites, and starting again. */
export function SiteMenu(props: Props) {
  const { anchor, saving, account, pageButtons, onPageButtons, draws, onDraws } = props
  const { onLinkLogo, onOpen, onEmpty, onSample, onClose } = props
  return (
    <Popover title="Your website" anchor={anchor} width={290} onClose={onClose}>
      <p className="note">
        {account
          ? STATUS[account.status]
          : saving
            ? 'Saved on this device as you go.'
            : 'This browser is not saving your work. Leaving or reloading will lose it.'}
      </p>
      {account && account.rows.length > (account.open ? 1 : 0) && (
        <ul className="websites" aria-label="Your websites">
          {account.rows.map((row) => (
            <WebsiteRow
              key={row.id}
              row={row}
              isOpen={row.id === account.open}
              onOpen={() => onOpen(row.id)}
              onRemove={() => account.onRemove(row.id)}
            />
          ))}
        </ul>
      )}
      <button
        type="button"
        role="switch"
        className="switch-row"
        aria-checked={pageButtons}
        onClick={() => onPageButtons(!pageButtons)}
      >
        Page buttons
        <span className="switch" />
      </button>
      <p className="note">
        {pageButtons
          ? 'See website shows a button for each page at the top.'
          : 'Hidden. Visitors only reach other pages through your own links.'}
      </p>
      <button type="button" role="switch" className="switch-row" aria-checked={draws} onClick={() => onDraws(!draws)}>
        Drawing tools
        <span className="switch" />
      </button>
      <p className="note">
        {draws ? 'For a Pencil. Off, you add ready-made shapes instead.' : 'Turn this on if you have a Pencil.'}
      </p>
      <div className="menu-rows">
        {!draws && (
          <button type="button" className="menu-row" onClick={onLinkLogo}>
            Link the floating logo
          </button>
        )}
        <button type="button" className="menu-row" onClick={onEmpty}>
          {account ? 'New empty website' : 'Start from empty'}
        </button>
        <button type="button" className="menu-row" onClick={onSample}>
          {account ? 'New from the pottery sample' : 'Start from the pottery sample'}
        </button>
      </div>
      <p className="note">
        {account
          ? 'The website you have open stays in your account.'
          : 'This replaces your website. Undo brings it back until you leave.'}
      </p>
      {account && <p className="note">Logged in as {account.email}.</p>}
      <div className="menu-rows">
        {account ? (
          <button type="button" className="menu-row" onClick={() => void account.onLogOut()}>
            Log out
          </button>
        ) : (
          <a className="menu-row" href="/login/">
            Log in or sign up
          </a>
        )}
        <a className="menu-row" href="/">
          About Doodle2Code
        </a>
        <a className="menu-row" href="/privacy/">
          Privacy and terms
        </a>
      </div>
    </Popover>
  )
}

function WebsiteRow({ row, isOpen, onOpen, onRemove }: {
  row: Row
  isOpen: boolean
  onOpen: () => void
  onRemove: () => Promise<boolean>
}) {
  const [step, setStep] = useState<'' | 'sure' | 'busy' | 'failed'>('')
  return (
    <li>
      <button type="button" className="website-name" aria-current={isOpen || undefined} disabled={isOpen} onClick={onOpen}>
        <b>{row.name}</b>
        <small>{isOpen ? 'Open now' : `Changed ${ago(row.updated)}`}</small>
      </button>
      {!isOpen && (
        <button
          type="button"
          className="website-delete"
          aria-label={`${step === 'sure' ? 'Really delete' : 'Delete'} ${row.name}`}
          disabled={step === 'busy'}
          onBlur={() => step === 'sure' && setStep('')}
          onClick={async () => {
            if (step !== 'sure') return setStep('sure')
            setStep('busy')
            if (!(await onRemove())) setStep('failed')
          }}
        >
          {step === 'sure' ? 'Really?' : step === 'failed' ? 'Try again' : 'Delete'}
        </button>
      )}
    </li>
  )
}

const UNITS: [Intl.RelativeTimeFormatUnit, seconds: number][] = [
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
]

function ago(time: string) {
  const seconds = (Date.now() - Date.parse(time)) / 1000
  const [unit, size] = UNITS.find(([, size]) => seconds >= size) ?? []
  if (!unit || !size) return 'just now'
  return new Intl.RelativeTimeFormat('en').format(-Math.floor(seconds / size), unit)
}
