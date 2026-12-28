import { useState } from 'react'
import { Popover } from '../draw/Popover'
import { HOME, type Page } from './site'

type Props = {
  pages: Page[]
  current: string
  onOpen: (id: string) => void
  onRename: (id: string, name: string) => void
  onDelete: (id: string) => void
}

/** The pages of your website. Tap the one you are on to rename or delete it. */
export function PageTabs({ pages, current, onOpen, onRename, onDelete }: Props) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const page = pages.find((p) => p.id === current)

  return (
    <>
      <nav className="page-tabs glass" aria-label="Pages">
        {pages.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-current={id === current ? 'page' : undefined}
            onClick={(event) =>
              id === current ? setAnchor(event.currentTarget.getBoundingClientRect()) : onOpen(id)
            }
          >
            {name || 'Untitled'}
          </button>
        ))}
      </nav>
      {anchor && page && (
        <Popover title="Page" anchor={anchor} width={280} onClose={() => setAnchor(null)}>
          <label className="field">
            Name
            <input
              value={page.name}
              maxLength={24}
              onChange={(event) => onRename(page.id, event.target.value)}
            />
          </label>
          {page.id !== HOME && (
            <button
              type="button"
              className="menu-row danger-row"
              onClick={() => {
                setAnchor(null)
                onDelete(page.id)
              }}
            >
              Delete page
            </button>
          )}
        </Popover>
      )}
    </>
  )
}
