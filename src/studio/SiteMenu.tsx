import { useState, type ReactNode } from 'react'
import { Popover } from '../draw/Popover'
import { CheckIcon, ChevronIcon, LinkArrowIcon, PagesIcon, TemplateIcon } from './icons'
import { Websites } from './Websites'

type Props = {
  anchor: DOMRect
  saving: boolean
  name: string // of the website on screen
  draws: boolean
  onRename: (name: string) => void
  onTemplate: () => void
  onLinkLogo: () => void // where you cannot circle it with a Pencil
  onEmpty: () => void
  onSample: () => void
  onClose: () => void
}

type SectionName = 'Websites' | 'Design'

/** Behind the logo: your websites and what they look like, each in a section that opens with a tap. */
export function SiteMenu(props: Props) {
  const { anchor, saving, name, draws, onRename, onTemplate, onLinkLogo, onEmpty, onSample, onClose } = props
  const [open, setOpen] = useState<SectionName | null>(null)
  const section = (of: SectionName) => ({
    name: of,
    isOpen: open === of,
    onToggle: () => setOpen(open === of ? null : of),
  })
  return (
    <Popover title="Your website" anchor={anchor} width={320} onClose={onClose}>
      {saving ? (
        <Saved>Saved on this device</Saved>
      ) : (
        <p className="note">This browser is not saving your work. Leaving or reloading will lose it.</p>
      )}
      <Section {...section('Websites')} icon={<PagesIcon />} value={name}>
        <Websites
          list={[{ id: 'here', name, note: 'Open now', isOpen: true }]}
          onRename={(_, next) => {
            onRename(next)
            return Promise.resolve(true)
          }}
          onEmpty={onEmpty}
          onSample={onSample}
        />
        <p className="note">A new one replaces this one. Undo brings it back.</p>
      </Section>
      <Section {...section('Design')} icon={<TemplateIcon />}>
        <Design draws={draws} onTemplate={onTemplate} onLinkLogo={onLinkLogo} />
      </Section>
    </Popover>
  )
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
