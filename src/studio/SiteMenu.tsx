import { useState, type ReactNode } from 'react'
import { Popover } from '../draw/Popover'
import {
  CheckIcon,
  ChevronIcon,
  DeleteIcon,
  DownloadIcon,
  LeaveIcon,
  LinkArrowIcon,
  PagesIcon,
  PersonIcon,
  SwitchIcon,
  TemplateIcon,
} from './icons'
import type { Status } from './sync'
import type { AccountView } from './useSync'
import { Websites, type Listed } from './Websites'

type Props = {
  anchor: DOMRect
  saving: boolean
  account: AccountView | null // null while nobody is logged in
  name: string // of the website on screen
  draws: boolean
  onRename: (name: string) => void
  onTemplate: () => void
  onLinkLogo: () => void // where you cannot circle it with a Pencil
  onOpen: (id: string) => void // another website from your account
  onEmpty: () => void
  onSample: () => void
  onClose: () => void
}

type SectionName = 'Websites' | 'Design' | 'Account'

// When something is wrong, it says what that means for your work.
const PROBLEM: Partial<Record<Status, string>> = {
  offline: 'Saved on this device. It goes to your account when you’re back online.',
  full: 'Saved, but not all your pictures fit in your account. Those only show on this device.',
  big: 'This website is too big for your account. It is only saved on this device.',
  many: 'Your account is full. Delete a website you no longer need to save this one.',
  old: 'This website was made with a newer version. Reload the page to go on.',
}

/** Behind the logo: your websites, what they look like and your account, each in a section that opens with a tap. */
export function SiteMenu(props: Props) {
  const { anchor, saving, account, name, draws, onClose } = props
  const { onRename, onTemplate, onLinkLogo, onOpen, onEmpty, onSample } = props
  const [open, setOpen] = useState<SectionName | null>(null)
  const section = (of: SectionName) => ({
    name: of,
    isOpen: open === of,
    onToggle: () => setOpen(open === of ? null : of),
  })
  const problem = account
    ? PROBLEM[account.status]
    : !saving && 'This browser is not saving your work. Leaving or reloading will lose it.'
  return (
    <Popover title="Your website" anchor={anchor} width={320} onClose={onClose}>
      {problem ? (
        <p className="note">{problem}</p>
      ) : account?.status === 'saving' ? (
        <p className="saved busy">Saving…</p>
      ) : (
        <Saved>{account ? 'Saved' : 'Saved on this device'}</Saved>
      )}
      <Section {...section('Websites')} icon={<PagesIcon />} value={name}>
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
      </Section>
      <Section {...section('Design')} icon={<TemplateIcon />}>
        <Design draws={draws} onTemplate={onTemplate} onLinkLogo={onLinkLogo} />
      </Section>
      {account ? (
        <Section {...section('Account')} icon={<PersonIcon />}>
          <Account account={account} />
        </Section>
      ) : (
        <div className="menu-section">
          <a className="menu-link" href="/login/">
            <PersonIcon />
            Log in or sign up
          </a>
        </div>
      )}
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

type SectionProps = {
  name: string
  icon: ReactNode
  value?: string // what it is set to now
  isOpen: boolean
  onToggle: () => void
  children: ReactNode
}

function Section({ name, icon, value, isOpen, onToggle, children }: SectionProps) {
  return (
    <section className="menu-section">
      <h3>
        <button type="button" aria-expanded={isOpen} onClick={onToggle}>
          {icon}
          {name}
          <small>{!isOpen && value}</small>
          <ChevronIcon />
        </button>
      </h3>
      {isOpen && <div className="menu-inside">{children}</div>}
    </section>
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

function Design({ draws, onTemplate, onLinkLogo }: Pick<Props, 'draws' | 'onTemplate' | 'onLinkLogo'>) {
  return (
    <div className="menu-rows">
      <button type="button" className="menu-row" onClick={onTemplate}>
        <TemplateIcon />
        Template and colors
      </button>
      {!draws && (
        <button type="button" className="menu-row" onClick={onLinkLogo}>
          <LinkArrowIcon />
          Link the floating logo
        </button>
      )}
    </div>
  )
}
