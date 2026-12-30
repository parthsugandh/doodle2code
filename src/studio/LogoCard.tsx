import { useEffect, useMemo, useRef, useState } from 'react'
import { Popover, Segments } from '../draw/Popover'
import { DeleteIcon, PencilIcon, PictureIcon } from './icons'
import { around, cutLogo, keepLogo, logoFrom, type CutLogo, type OwnLogo } from './ownLogo'
import { usePicture } from './pictures'
import type { Thing } from './things'

const NO_ROOM = 'This device has no room to save that logo. It will be gone when you leave.'

type SaveProps = {
  thing: Thing // what you chose
  things: Thing[] // everything on this slide
  anchor: DOMRect
  onSave: (logo: OwnLogo, problem: string) => void
  onClose: () => void
}

/** Makes your logo out of what you drew or added. You see it first. */
export function SaveLogo({ thing, things, anchor, onSave, onClose }: SaveProps) {
  const group = useMemo(() => around(thing, things), [thing, things])
  // Letters you drew next to each other are one logo. Next to a picture there may be anything.
  const [which, setWhich] = useState<'one' | 'all'>(group.every((t) => !t.content) ? 'all' : 'one')
  const [made, setMade] = useState<{ from: Thing[]; cut: CutLogo | null; address: string }>()
  const [busy, setBusy] = useState(false)
  const from = useMemo(() => (which === 'all' ? group : [thing]), [which, group, thing])

  useEffect(() => {
    let here = true
    let address = ''
    logoFrom(from).then(
      (cut) => {
        if (!here) return
        address = URL.createObjectURL(cut.blob)
        setMade({ from, cut, address })
      },
      () => here && setMade({ from, cut: null, address }),
    )
    return () => {
      here = false
      URL.revokeObjectURL(address)
    }
  }, [from])

  const ready = made?.from === from ? made : undefined

  async function save(cut: CutLogo) {
    setBusy(true)
    const { logo, saved } = await keepLogo(cut, from)
    onSave(logo, saved ? '' : NO_ROOM)
  }

  return (
    <Popover title="Your logo" anchor={anchor} width={300} onClose={onClose}>
      <div className={ready?.cut?.light ? 'logo-shown on-dark' : 'logo-shown'} aria-busy={!ready}>
        {ready?.cut && <img src={ready.address} alt="Your logo" />}
      </div>
      {group.length > 1 && (
        <Segments label="What is on it" options={{ one: 'Only this', all: 'All together' }} value={which} onChange={setWhich} />
      )}
      {ready && !ready.cut ? (
        <p className="note wrong" role="alert">
          This could not be made into a logo.
        </p>
      ) : (
        <p className="note">It moves from this slide to the top of your website, and onto the browser tab.</p>
      )}
      <button type="button" className="use-logo" disabled={!ready?.cut || busy} onClick={() => void save(ready!.cut!)}>
        Save as my logo
      </button>
    </Popover>
  )
}

type CardProps = {
  anchor: DOMRect
  logo: OwnLogo | undefined
  draws: boolean // with a Pencil, or else by tapping
  onBack: () => void
  onChange: (logo: OwnLogo | undefined) => void
  onEdit: (logo: OwnLogo) => void // on the slide again
  onClose: () => void
}

/** The logo you have, or how you get one. */
export function LogoCard({ anchor, logo, draws, onBack, onChange, onEdit, onClose }: CardProps) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const input = useRef<HTMLInputElement>(null)

  async function use(file: File) {
    setBusy(true)
    setProblem('')
    try {
      const kept = await keepLogo(await cutLogo(file))
      onChange(kept.logo)
      if (!kept.saved) setProblem(NO_ROOM)
    } catch {
      setProblem('That file could not be opened as a picture.')
    }
    setBusy(false)
  }

  return (
    <Popover title="Your logo" anchor={anchor} width={300} onBack={onBack} onClose={onClose}>
      {logo ? (
        <Shown logo={logo} />
      ) : (
        <p className="note">
          {draws ? 'Draw it on your slide with the pen. Then tap it, and tap Logo.' : 'Add a picture of it here, or tap anything on your slide and then Logo.'}
        </p>
      )}
      <div className="menu-rows">
        {logo && (
          <button type="button" className="menu-row" disabled={busy} onClick={() => onEdit(logo)}>
            <PencilIcon />
            Change it on the slide
          </button>
        )}
        <button type="button" className="menu-row" disabled={busy} onClick={() => input.current?.click()}>
          <PictureIcon />
          {logo ? 'Use another picture' : 'Add a picture'}
        </button>
        {logo && (
          <button type="button" className="menu-row danger-row" disabled={busy} onClick={() => onChange(undefined)}>
            <DeleteIcon />
            Take my logo away
          </button>
        )}
      </div>
      {problem && (
        <p className="note wrong" role="alert">
          {problem}
        </p>
      )}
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
    </Popover>
  )
}

function Shown({ logo }: { logo: OwnLogo }) {
  const address = usePicture(logo.file)
  return <div className={logo.light ? 'logo-shown on-dark' : 'logo-shown'}>{address && <img src={address} alt="Your logo" />}</div>
}
