import { useRef, useState } from 'react'
import { Popover } from '../draw/Popover'
import { DeleteIcon, PencilIcon, PictureIcon } from './icons'
import { LogoPad } from './LogoPad'
import { addLogo, drawnLogo, type OwnLogo } from './ownLogo'

type Props = {
  anchor: DOMRect
  website: string // which one is open
  logo: OwnLogo | undefined
  colors: string[]
  onChange: (logo: OwnLogo | undefined) => void
  onClose: () => void
}

/** Puts your own logo on the finished website: drawn right here, or from a picture. */
export function LogoCard({ anchor, website, logo, colors, onChange, onClose }: Props) {
  const [drawing, setDrawing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const input = useRef<HTMLInputElement>(null)

  async function use(from: Blob) {
    setBusy(true)
    setProblem('')
    try {
      const { saved, ...made } = await addLogo(from)
      onChange(made)
      if (saved) return onClose()
      setProblem('This device has no room to save that logo. It will be gone when you leave.')
    } catch {
      setProblem('That file could not be opened as a picture.')
    }
    setBusy(false)
  }

  return (
    <Popover title="Your logo" anchor={anchor} width={336} overWebsite onBack={drawing ? () => setDrawing(false) : undefined} onClose={onClose}>
      {drawing ? (
        <LogoPad website={website} colors={colors} busy={busy} onUse={(lines) => void use(drawnLogo(lines))} />
      ) : (
        <>
          <button type="button" className="menu-row icon-row" disabled={busy} onClick={() => setDrawing(true)}>
            <PencilIcon />
            Draw it
          </button>
          <button type="button" className="menu-row icon-row" disabled={busy} onClick={() => input.current?.click()}>
            <PictureIcon />
            Add a picture
          </button>
          {logo && (
            <button
              type="button"
              className="menu-row icon-row danger-row"
              disabled={busy}
              onClick={() => {
                onChange(undefined)
                onClose()
              }}
            >
              <DeleteIcon />
              Take my logo away
            </button>
          )}
          <p className="note">
            Visitors see it here and on the tab. A small “Made with Doodle2Code” then moves to the bottom of the page.
          </p>
          <input
            ref={input}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = '' // so that you can pick the same one again
              if (file) void use(file)
            }}
          />
        </>
      )}
      {problem && (
        <p className="note wrong" role="alert">
          {problem}
        </p>
      )}
    </Popover>
  )
}
