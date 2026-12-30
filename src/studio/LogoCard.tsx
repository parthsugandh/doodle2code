import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import { Popover, Segments } from '../draw/Popover'
import type { Traced } from '../shape/trace'
import { AddIcon, DeleteIcon, DownloadIcon, PencilIcon, PictureIcon, SvgIcon } from './icons'
import { around, cutLogo, keepLogo, logoFrom, type CutLogo, type OwnLogo } from './ownLogo'
import { usePicture } from './pictures'
import { plain, saveFile } from './saveFile'
import type { Thing } from './things'
import { toSvg } from './toSvg'

const NO_ROOM = 'This device has no room to save that logo. It will be gone when you leave.'
const NO_PICTURE = 'That file could not be opened as a picture.'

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

/** One of your websites, with the logo it has. */
export type Branded = { id: string; name: string; isOpen: boolean; logo?: { file: string; light?: boolean } }

type CardProps = {
  place: Pick<ComponentProps<typeof Popover>, 'anchor' | 'beside' | 'corner'>
  websites: Branded[]
  onChange: (id: string, logo: OwnLogo | undefined) => Promise<boolean> // false when it did not work
  onEdit: (id: string, fresh: boolean) => void // on a sheet of its own; fresh begins with an empty one
  onClose: () => void
}

/** The logos of all your websites. Choose one, and change it or make another. */
export function LogoCard({ place, websites, onChange, onEdit, onClose }: CardProps) {
  const [chosen, choose] = useState(() => websites.find((one) => one.isOpen)?.id)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [tracing, setTracing] = useState<File | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const asSvg = useRef(false) // what the picture you pick is for
  const website = websites.find((one) => one.id === chosen) ?? websites[0]
  const { id, name, logo, isOpen } = website

  async function change(make: () => Promise<{ logo: OwnLogo; saved: boolean } | undefined>) {
    setBusy(true)
    setProblem('')
    try {
      const kept = await make()
      if (!(await onChange(id, kept?.logo))) setProblem('Your account can’t be reached, so nothing changed. Try again when you’re online.')
      else {
        setTracing(null)
        if (kept && !kept.saved) setProblem(NO_ROOM)
      }
    } catch {
      setProblem(NO_PICTURE)
    }
    setBusy(false)
  }

  const pick = (svg: boolean) => {
    asSvg.current = svg
    setProblem('')
    input.current?.click()
  }

  const wrong = problem && (
    <p className="note wrong" role="alert">
      {problem}
    </p>
  )

  if (tracing) {
    return (
      <Popover title="Picture to SVG" {...place} width={336} onBack={() => setTracing(null)} onClose={onClose}>
        <ToSvg from={tracing} name={name} busy={busy} onUse={(cut) => void change(() => keepLogo(cut))} />
        {wrong}
      </Popover>
    )
  }

  return (
    <Popover title={websites.length > 1 ? 'Your logos' : 'Your logo'} {...place} width={336} onClose={onClose}>
      {websites.length > 1 ? (
        <div className="logos" role="group" aria-label="Your websites">
          {websites.map((one) => (
            <button
              key={one.id}
              type="button"
              aria-pressed={one === website}
              disabled={busy}
              onClick={() => {
                setProblem('')
                choose(one.id)
              }}
            >
              <Shown logo={one.logo} />
              <span>{one.name}</span>
            </button>
          ))}
        </div>
      ) : (
        <Shown logo={logo} />
      )}
      <div className="menu-rows" aria-busy={busy}>
        {logo && (
          <button type="button" className="menu-row" disabled={busy} onClick={() => onEdit(id, false)}>
            <PencilIcon />
            {isOpen ? 'Edit' : 'Open this website and edit'}
          </button>
        )}
        <button type="button" className="menu-row" disabled={busy} onClick={() => onEdit(id, true)}>
          <AddIcon />
          {logo ? 'Make a new one' : 'Make one'}
        </button>
        <button type="button" className="menu-row" disabled={busy} onClick={() => pick(false)}>
          <PictureIcon />
          {logo ? 'Replace with a picture' : 'Use a picture'}
        </button>
        <button type="button" className="menu-row" disabled={busy} onClick={() => pick(true)}>
          <SvgIcon />
          Turn a picture into SVG
        </button>
        {logo && (
          <button type="button" className="menu-row danger-row" disabled={busy} onClick={() => void change(async () => undefined)}>
            <DeleteIcon />
            Take this logo away
          </button>
        )}
      </div>
      {wrong}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = '' // so that you can pick the same one again
          if (!file) return
          if (asSvg.current) setTracing(file)
          else void change(async () => keepLogo(await cutLogo(file)))
        }}
      />
    </Popover>
  )
}

export function Shown({ logo }: { logo: Branded['logo'] }) {
  return logo ? <Kept logo={logo} /> : <div className="logo-shown none">No logo yet</div>
}

function Kept({ logo }: { logo: NonNullable<Branded['logo']> }) {
  const address = usePicture(logo.file)
  return <div className={logo.light ? 'logo-shown on-dark' : 'logo-shown'}>{address && <img src={address} alt="Logo" />}</div>
}

type SvgProps = { from: File; name: string; busy: boolean; onUse: (cut: CutLogo) => void }

/** Shows what a picture looks like as an SVG, next to how it was. */
function ToSvg({ from, name, busy, onUse }: SvgProps) {
  const [traced, setTraced] = useState<Traced | null>()
  const [open, setOpen] = useState(false) // whether you see through what lies around the logo
  const [shows, setShows] = useState<'svg' | 'before'>('svg')
  const [cut, setCut] = useState<{ svg: string; logo: CutLogo; address: string } | null>()
  const [before, setBefore] = useState('')

  useEffect(() => {
    let here = true
    const address = URL.createObjectURL(from)
    toSvg(from).then(
      (found) => {
        if (!here) return
        setBefore(address)
        setTraced(found)
        setOpen(found.paper)
      },
      () => here && setTraced(null),
    )
    return () => {
      here = false
      URL.revokeObjectURL(address)
    }
  }, [from])

  const svg = traced && ((open && traced.cut) || traced.whole)
  useEffect(() => {
    if (!svg) return
    let here = true
    let address = ''
    cutLogo(new Blob([svg], { type: 'image/svg+xml' })).then(
      (logo) => {
        if (!here) return
        address = URL.createObjectURL(logo.blob)
        setCut({ svg, logo, address })
      },
      () => here && setCut(null),
    )
    return () => {
      here = false
      URL.revokeObjectURL(address)
    }
  }, [svg])

  if (traced === null || cut === null) {
    return (
      <p className="note wrong" role="alert">
        There is no logo to find on that file. Try another picture.
      </p>
    )
  }
  const ready = cut?.svg === svg ? cut : undefined
  return (
    <>
      <div className={`logo-shown large${shows === 'svg' && ready?.logo.light ? ' on-dark' : ''}`} aria-busy={!ready}>
        {!ready ? <p role="status">Drawing it again as shapes…</p> : <img src={shows === 'svg' ? ready.address : before} alt={shows === 'svg' ? 'The SVG' : 'Your picture'} />}
      </div>
      <Segments label="What you see" options={{ svg: 'SVG', before: 'Your picture' }} value={shows} onChange={setShows} />
      {traced?.cut && (
        <button type="button" className="menu-row" role="switch" aria-checked={open} onClick={() => setOpen(!open)}>
          See-through background
          <span className="switch" />
        </button>
      )}
      <p className="note">
        {traced && !traced.plain
          ? 'This looks like a photo. An SVG works best for a logo with a few plain colors.'
          : 'An SVG is made of shapes instead of pixels, so it stays sharp at any size.'}
      </p>
      <button type="button" className="use-logo" disabled={!ready || busy} onClick={() => onUse(ready!.logo)}>
        Use as my logo
      </button>
      <button
        type="button"
        className="menu-row as-file"
        disabled={!ready}
        onClick={() => saveFile(ready!.logo.blob, `${plain(name)} logo.svg`)}
      >
        <DownloadIcon />
        Save the SVG file
      </button>
    </>
  )
}
