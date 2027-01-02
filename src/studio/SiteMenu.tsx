import { useState, type ReactNode } from 'react'
import { Popover } from '../draw/Popover'
import {
  ChevronIcon,
  DeleteIcon,
  DownloadIcon,
  LeaveIcon,
  PagesIcon,
  PersonIcon,
  ShowIcon,
} from './icons'
import { OlderVersion } from './OlderVersion'
import { PROBLEM } from './problem'
import type { Site } from './site'
import type { AccountView } from './useSync'
import { Websites, type Listed } from './Websites'
import { saveFile } from './saveFile'

type Props = {
  anchor: DOMRect
  saving: boolean
  account: AccountView | null // null while nobody is logged in
  guest?: boolean // trying it without an account, so nothing is kept
  name: string // of the website on screen
  onRename: (name: string) => void
  onOpen: (id: string) => void // another website from your account
  onBringBack: (old: Site) => void // how the website on screen was before
  onEmpty: () => void
  onSample: () => void
  inSight?: boolean // the buttons around your slide always show; undefined when they do anyway
  onInSight: (on: boolean) => void
  onClose: () => void
}

type Name = 'websites' | 'account'

/** Behind the circle with your letter: your websites, and your account. Opening one closes the other. */
export function MenuCard(props: Props) {
  const { anchor, saving, account, guest, name, onRename, onOpen, onBringBack, onEmpty, onSample, inSight, onInSight, onClose } = props
  const [open, setOpen] = useState<Name | null>(null)
  const [older, setOlder] = useState(false)
  const problem = account
    ? PROBLEM[account.status]
    : guest
      ? 'You’re a guest, so nothing you make is saved. Leaving or reloading starts over. Sign up to keep your work.'
      : !saving && 'This browser is not saving your work. Leaving or reloading will lose it.'
  const list = listOf(name, account)
  const count = list.length === 1 ? '1 website' : `${list.length} websites`
  const back = () => {
    setOpen(null)
    document.getElementById(`menu-${open}`)?.focus() // this button is about to go
  }
  const section = (which: Name) => ({
    name: which,
    isOpen: open === which,
    onToggle: () => setOpen(open === which ? null : which),
  })

  if (older && account) {
    const close = () => {
      setOlder(false)
      requestAnimationFrame(() => document.getElementById('menu-older')?.focus())
    }
    return <OlderVersion anchor={anchor} account={account} onBringBack={onBringBack} onBack={close} onClose={onClose} />
  }

  return (
    <Popover title="Menu" anchor={anchor} width={336} onBack={open ? back : undefined} onClose={onClose}>
      {problem && <p className="note menu-problem">{problem}</p>}
      <div className="menu-sections">
        <Section
          {...section('websites')}
          title="Websites"
          note={problem ? count : account?.status === 'saving' ? `${count}, saving…` : `${count}, saved`}
          icon={<PagesIcon />}
        >
          <Websites
            list={list}
            onOpen={onOpen}
            onRename={async (id, next) => {
              if (account && id !== HERE && id !== account.open) return account.onRename(id, next)
              onRename(next)
              return true
            }}
            onOlder={account?.open ? () => setOlder(true) : undefined}
            onEmpty={onEmpty}
            onSample={onSample}
          />
          {!account && <p className="note">A new one replaces this one. Undo brings it back.</p>}
        </Section>
        <Section
          {...section('account')}
          title="Account"
          note={account?.email ?? (guest ? 'Trying it as a guest' : 'Not logged in')}
          icon={account?.initial || <PersonIcon />}
        >
          <div className="menu-rows">
            {inSight !== undefined && (
              <button
                type="button"
                className="menu-row"
                role="switch"
                aria-checked={inSight}
                onClick={() => onInSight(!inSight)}
              >
                <ShowIcon />
                Always show slide controls
                <span className="switch" />
              </button>
            )}
            {!account && guest && (
              <>
                <a className="menu-row" href="/signup/">
                  <PersonIcon />
                  Sign up to keep your work
                </a>
                <a className="menu-row" href="/login/">
                  <PersonIcon />
                  Log in
                </a>
              </>
            )}
            {!account && !guest && (
              <a className="menu-row" href="/login/">
                <PersonIcon />
                Log in or sign up
              </a>
            )}
          </div>
          {account && <Account key={String(open === 'account')} account={account} />}
        </Section>
      </div>
    </Popover>
  )
}

type SectionProps = {
  name: Name
  title: string
  note: string
  icon: ReactNode
  isOpen: boolean
  onToggle: () => void
  children: ReactNode
}

function Section({ name, title, note, icon, isOpen, onToggle, children }: SectionProps) {
  const id = `menu-${name}`
  return (
    <section className={isOpen ? `menu-section of-${name} open` : `menu-section of-${name}`}>
      <button
        type="button"
        id={id}
        className="menu-head"
        aria-expanded={isOpen}
        aria-controls={`${id}-inside`}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-note`}
        onClick={onToggle}
      >
        <span className="menu-badge">{icon}</span>
        <span className="menu-words">
          <b id={`${id}-title`}>{title}</b>
          <small id={`${id}-note`}>{note}</small>
        </span>
        <ChevronIcon />
      </button>
      <div className="menu-body" id={`${id}-inside`} inert={!isOpen}>
        <div>
          <div className="menu-inside">{children}</div>
        </div>
      </div>
    </section>
  )
}

const HERE = 'here' // the website on screen, when your account does not have it yet

function listOf(name: string, account: AccountView | null): Listed[] {
  const rows = account?.rows ?? []
  const open = { name, isOpen: true }
  const others = rows.map((row) => ({
    id: row.id,
    ...(row.id === account?.open ? open : { name: row.name, isOpen: false }),
    note: `${row.id === account?.open ? 'Open now' : `Changed ${ago(row.updated)}`}${row.link ? ', shared' : ''}`,
    onRemove: () => account!.onRemove(row.id),
  }))
  return others.some((site) => site.isOpen) ? others : [{ id: HERE, note: 'Open now', ...open }, ...others]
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
      saveFile(await account.onDownload(), 'doodle2code.zip')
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
      <div className="menu-rows">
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
