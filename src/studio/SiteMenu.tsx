import type { ReactNode } from 'react'
import { Popover } from '../draw/Popover'
import { CheckIcon, LinkArrowIcon, SampleIcon, TemplateIcon } from './icons'

type Props = {
  anchor: DOMRect
  saving: boolean
  draws: boolean
  onTemplate: () => void
  onLinkLogo: () => void // where you cannot circle it with a Pencil
  onEmpty: () => void
  onSample: () => void
  onClose: () => void
}

/** Behind the logo: whether your work is safe, this website, and starting a new one. */
export function SiteMenu(props: Props) {
  const { anchor, saving, draws, onTemplate, onLinkLogo, onEmpty, onSample, onClose } = props
  return (
    <Popover title="Your website" anchor={anchor} width={310} onClose={onClose}>
      {saving ? (
        <Saved>Saved on this device</Saved>
      ) : (
        <p className="note">This browser is not saving your work. Leaving or reloading will lose it.</p>
      )}
      <ThisWebsite draws={draws} onTemplate={onTemplate} onLinkLogo={onLinkLogo} />
      <NewWebsite onEmpty={onEmpty} onSample={onSample}>
        <p className="note">Replaces this one. Undo brings it back.</p>
      </NewWebsite>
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

function Section({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="menu-section" aria-label={name}>
      <h3>{name}</h3>
      {children}
    </section>
  )
}

function ThisWebsite({ draws, onTemplate, onLinkLogo }: Pick<Props, 'draws' | 'onTemplate' | 'onLinkLogo'>) {
  return (
    <Section name="This website">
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
    </Section>
  )
}

type NewProps = Pick<Props, 'onEmpty' | 'onSample'> & { children?: ReactNode }

function NewWebsite({ onEmpty, onSample, children }: NewProps) {
  return (
    <Section name="Start a new one">
      <div className="menu-tiles">
        <button type="button" onClick={onEmpty}>
          <TemplateIcon />
          From a template
        </button>
        <button type="button" onClick={onSample}>
          <SampleIcon />
          From the sample
        </button>
      </div>
      {children}
    </Section>
  )
}
