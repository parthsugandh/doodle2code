import { useState } from 'react'
import { Popover } from '../draw/Popover'
import { isWeb, readAddress } from './links'

type Props = {
  name: string // what is being linked
  anchor: DOMRect
  goesTo: string | null
  goesToName: string | null
  typing: boolean // go straight to the web address
  onPage: () => void // choose one from pictures
  onLink: (goesTo: string | null) => void
  onClose: () => void
}

/** Says whether something is linked, and offers the two ways to link it: a page, or the web. */
export function LinkCard(props: Props) {
  const { name, anchor, goesTo, goesToName, typing, onPage, onLink, onClose } = props
  const [typed, setTyped] = useState(goesTo && isWeb(goesTo) ? goesTo : '')
  const [wrong, setWrong] = useState(false)

  function finish() {
    const address = readAddress(typed)
    if (address) onLink(address)
    else setWrong(true)
  }

  return (
    <Popover title={name} anchor={anchor} width={310} onClose={onClose}>
      <p className={goesToName ? 'link-state on' : 'link-state'} role="status">
        {goesToName ? `Linked to ${goesToName}` : 'Not linked yet'}
      </p>
      <button type="button" className="link-choice" onClick={onPage}>
        {goesTo && !isWeb(goesTo) ? 'Link to another page' : 'Link to a page'}
      </button>
      <form
        className="link-web"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          finish()
        }}
      >
        <label className="field">
          Or link to the web
          <input
            type="url"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="example.com"
            autoFocus={typing}
            value={typed}
            aria-invalid={wrong}
            aria-describedby={wrong ? 'wrong-address' : undefined}
            onChange={(event) => {
              setTyped(event.target.value)
              setWrong(false)
            }}
          />
        </label>
        <button type="submit" disabled={typed.trim() === ''}>
          Link
        </button>
      </form>
      {wrong && (
        <p className="note wrong" id="wrong-address" role="alert">That doesn’t look like a web address, an email or a phone number.</p>
      )}
      {goesTo && (
        <button type="button" className="menu-row danger-row" onClick={() => onLink(null)}>
          Remove link
        </button>
      )}
    </Popover>
  )
}
