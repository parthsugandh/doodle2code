import { Popover } from '../draw/Popover'

type Props = {
  anchor: DOMRect
  saving: boolean
  onEmpty: () => void
  onSample: () => void
  onClose: () => void
}

/** Behind the logo: whether your work is safe, and starting again. */
export function SiteMenu({ anchor, saving, onEmpty, onSample, onClose }: Props) {
  return (
    <Popover title="Your website" anchor={anchor} width={290} onClose={onClose}>
      <p className="note">
        {saving
          ? 'Saved on this device as you draw.'
          : 'This browser is not saving your work. Leaving or reloading will lose it.'}
      </p>
      <div className="menu-rows">
        <button type="button" className="menu-row" onClick={onEmpty}>
          Start from empty
        </button>
        <button type="button" className="menu-row" onClick={onSample}>
          Start from the pottery sample
        </button>
      </div>
      <p className="note">This replaces your website. Undo brings it back until you leave.</p>
    </Popover>
  )
}
