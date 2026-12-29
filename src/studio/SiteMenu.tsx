import { useState, type ReactNode } from 'react'
import { Popover } from '../draw/Popover'
import { CheckIcon, DeleteIcon, DownloadIcon, LeaveIcon, PersonIcon, ShowIcon, SwitchIcon } from './icons'
import type { Status } from './sync'
import type { AccountView } from './useSync'
import { Websites, type Listed } from './Websites'

type Props = {
  anchor: DOMRect
  saving: boolean
  account: AccountView | null // null while nobody is logged in
  name: string // of the website on screen
  onRename: (name: string) => void
  onOpen: (id: string) => void // another website from your account
  onEmpty: () => void
  onSample: () => void
  inSight?: boolean // the buttons around your slide always show; undefined when they do anyway
  onInSight: (on: boolean) => void
  onClose: () => void
}

// When something is wrong, it says what that means for your work.
const PROBLEM: Partial<Record<Status, string>> = {
  offline: 'Saved on this device. It goes to your account when you’re back online.',
  full: 'Saved, but not all your pictures fit in your account. Those only show on this device.',
  big: 'This website is too big for your account. It is only saved on this device.',
  many: 'Your account is full. Delete a website you no longer need to save this one.',
  old: 'This website was made with a newer version. Reload the page to go on.',
}

/** Behind the circle with your letter: your websites, and your account. */
export function MenuCard(props: Props) {
  const { anchor, saving, account, name, onRename, onOpen, onEmpty, onSample, inSight, onInSight, onClose } = props
  const [inAccount, setInAccount] = useState(false)
  const problem = account
    ? PROBLEM[account.status]
    : !saving && 'This browser is not saving your work. Leaving or reloading will lose it.'

  if (inAccount && account) {
    const back = (
      <button type="button" className="popover-action" onClick={() => setInAccount(false)}>
        Back
      </button>
    )
    return (
      <Popover title="Account" anchor={anchor} width={320} action={back} onClose={onClose}>
        <Account account={account} />
      </Popover>
    )
  }
  return (
    <Popover title="Websites" anchor={anchor} width={320} onClose={onClose}>
      {problem ? (
        <p className="note">{problem}</p>
      ) : account?.status === 'saving' ? (
        <p className="saved busy">Saving…</p>
      ) : (
        <Saved>{account ? 'Saved' : 'Saved on this device'}</Saved>
      )}
      <Websites
        list={listOf(name, account)}
        onOpen={onOpen}
        onRename={async (id, next) => {
          if (account && id !== HERE && id !== account.open) return account.onRename(id, next)
          onRename(next)
          return true
        }}
        onEmpty={onEmpty}
        onSample={onSample}
      />
      {!account && <p className="note">A new one replaces this one. Undo brings it back.</p>}
      <div className="menu-rows menu-foot">
        {inSight !== undefined && (
          <button type="button" className="menu-row" role="switch" aria-checked={inSight} onClick={() => onInSight(!inSight)}>
            <ShowIcon />
            Always show slide controls
            <span className="switch" />
          </button>
        )}
        {account ? (
          <button type="button" className="menu-row" onClick={() => setInAccount(true)}>
            <PersonIcon />
            Account
          </button>
        ) : (
          <a className="menu-row" href="/login/">
            <PersonIcon />
            Log in or sign up
          </a>
        )}
      </div>
    </Popover>
  )
}

const HERE = 'here' // the website on screen, when your account does not have it yet

function listOf(name: string, account: AccountView | null): Listed[] {
  const rows = account?.rows ?? []
  const open = { name, note: 'Open now', isOpen: true }
  const others = rows.map((row) => ({
    id: row.id,
    ...(row.id === account?.open ? open : { name: row.name, note: `Changed ${ago(row.updated)}`, isOpen: false }),
    onRemove: () => account!.onRemove(row.id),
  }))
  return others.some((site) => site.isOpen) ? others : [{ id: HERE, ...open }, ...others]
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

function Saved({ children }: { children: ReactNode }) {
  return (
    <p className="saved">
      <CheckIcon />
      {children}
    </p>
  )
}

type Step = '' | 'leaving' | 'packing' | 'sure' | 'deleting'

function Account({ account }: { account: AccountView }) {
  const [step, setStep] = useState<Step>('')
  const [failed, setFailed] = useState('')
  const leave = async () => {
    setStep('leaving') // the last changes go to your account first
    await account.onLogOut()
    location.assign('/login/')
  }
  const download = async () => {
    setStep('packing')
    setFailed('')
    try {
      const address = URL.createObjectURL(await account.onDownload())
      const link = document.createElement('a')
      link.href = address
      link.download = 'doodle2code.zip'
      link.click()
      setTimeout(() => URL.revokeObjectURL(address), 60_000)
    } catch {
      setFailed('That did not work. Check your internet and try again.')
    }
    setStep('')
  }
  const remove = async () => {
    setStep('deleting')
    try {
      await account.onDelete()
      location.replace('/signup/')
    } catch {
      setFailed('Your account is not deleted yet. Check your internet, reload the page and try again.')
      setStep('')
    }
  }

  if (step === 'sure' || step === 'deleting') {
    return (
      <div className="menu-rows">
        <p className="note">
          This deletes your account, with every website, photo and font in it. Nobody can bring it back.
        </p>
        <button type="button" className="menu-row" autoFocus disabled={step === 'deleting'} onClick={() => setStep('')}>
          Keep my account
        </button>
        <button
          type="button"
          className="menu-row danger-row"
          disabled={step === 'deleting'}
          onClick={() => void remove()}
        >
          <DeleteIcon />
          {step === 'deleting' ? 'Deleting…' : 'Delete everything'}
        </button>
      </div>
    )
  }
  const busy = step !== ''
  return (
    <>
      <p className="account-email">{account.email}</p>
      <div className="menu-rows">
        <button type="button" className="menu-row" disabled={busy} onClick={() => void leave()}>
          <SwitchIcon />
          Switch account
        </button>
        <button type="button" className="menu-row" disabled={busy} onClick={() => void leave()}>
          <LeaveIcon />
          Log out
        </button>
        <button type="button" className="menu-row" disabled={busy} onClick={() => void download()}>
          <DownloadIcon />
          {step === 'packing' ? 'Packing…' : 'Download everything'}
        </button>
        <button type="button" className="menu-row danger-row" disabled={busy} onClick={() => setStep('sure')}>
          <DeleteIcon />
          Delete account
        </button>
      </div>
      {failed && (
        <p className="note" role="alert">
          {failed}
        </p>
      )}
    </>
  )
}
