import { Popover } from '../draw/Popover'

type Props = {
  anchor: DOMRect
  saving: boolean
  draws: boolean
  onLinkLogo: () => void // where you cannot circle it with a Pencil
  onEmpty: () => void
  onSample: () => void
  onClose: () => void
}

/** Behind the logo: whether your work is safe, and starting again. */
export function SiteMenu(props: Props) {
  const { anchor, saving, draws, onLinkLogo, onEmpty, onSample, onClose } = props
  return (
    <Popover title="Your website" anchor={anchor} width={290} onClose={onClose}>
      <p className="note">
        {saving
          ? 'Saved on this device as you go.'
          : 'This browser is not saving your work. Leaving or reloading will lose it.'}
      </p>
      <div className="menu-rows">
        {!draws && (
          <button type="button" className="menu-row" onClick={onLinkLogo}>
            Link the floating logo
          </button>
        )}
        <button type="button" className="menu-row" onClick={onEmpty}>
          Start from empty
        </button>
        <button type="button" className="menu-row" onClick={onSample}>
          Start from the sample
        </button>
      </div>
      <p className="note">This replaces your website. Undo brings it back until you leave.</p>
    </Popover>
  )
}
