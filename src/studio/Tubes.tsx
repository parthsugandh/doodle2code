import { PagesIcon, PersonIcon, TemplateIcon } from './icons'

export type TubeName = 'Websites' | 'Design' | 'Account'
const ICONS = { Websites: PagesIcon, Design: TemplateIcon, Account: PersonIcon }

type Props = {
  open: TubeName | null
  onOpen: (name: TubeName, anchor: DOMRect) => void
  onClose: () => void
}

/** Next to your slides: your websites, how they look, and your account. Each opens with one tap. */
export function Tubes({ open, onOpen, onClose }: Props) {
  return (
    <nav className={open ? 'tubes open' : 'tubes'} aria-label="Menu">
      {(Object.keys(ICONS) as TubeName[]).map((name) => {
        const Icon = ICONS[name]
        return (
          <button
            key={name}
            type="button"
            aria-expanded={open === name}
            title={name}
            onClick={(event) => {
              const anchor = event.currentTarget.getBoundingClientRect()
              onClose()
              if (open !== name) onOpen(name, anchor)
            }}
          >
            <Icon />
            <span>{name}</span>
          </button>
        )
      })}
    </nav>
  )
}
