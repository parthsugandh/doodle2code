import { useAccount } from '../account/useAccount'
import { Popover } from '../draw/Popover'

type Props = {
  anchor: DOMRect
  saving: boolean
  pageButtons: boolean // shown in the finished website
  onPageButtons: (shown: boolean) => void
  draws: boolean
  onDraws: (draws: boolean) => void
  onLinkLogo: () => void // where you cannot circle it with a Pencil
  onEmpty: () => void
  onSample: () => void
  onClose: () => void
}

/** Behind the logo: whether your work is safe, and starting again. */
export function SiteMenu(props: Props) {
  const { anchor, saving, pageButtons, onPageButtons, draws, onDraws, onLinkLogo, onEmpty, onSample, onClose } = props
  const account = useAccount()
  return (
    <Popover title="Your website" anchor={anchor} width={290} onClose={onClose}>
      <p className="note">
        {saving
          ? 'Saved on this device as you go.'
          : 'This browser is not saving your work. Leaving or reloading will lose it.'}
      </p>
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
          Start from empty
        </button>
        <button type="button" className="menu-row" onClick={onSample}>
          Start from the pottery sample
        </button>
      </div>
      <p className="note">This replaces your website. Undo brings it back until you leave.</p>
      {account && <p className="note">Logged in as {account.email}.</p>}
      <div className="menu-rows">
        {account ? (
          <button type="button" className="menu-row" onClick={() => void account.logOut()}>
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
