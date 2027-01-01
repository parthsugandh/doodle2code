import { useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Popover, Segments } from '../draw/Popover'
import type { Traced } from '../shape/trace'
import { MOST_LOGO_TEXT, type Brand, type LogoText } from './brand'
import { STEPPED } from './closer'
import { AddIcon, DeleteIcon, DownloadIcon, PencilIcon, PictureIcon } from './icons'
import { around, cutLogo, keepLogo, logoFrom, type CutLogo, type OwnLogo } from './ownLogo'
import { BrandLook } from './Logo'
import { usePicture } from './pictures'
import { plain, saveFile } from './saveFile'
import type { Thing } from './things'
import { toSvg } from './toSvg'
import type { Settings } from './settings'
import { useCloser } from './useCloser'
import { FontPicker, WordColors } from './WordsCard'
import { Zoom } from './Zoom'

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
      <Look dark={ready?.cut?.light} busy={!ready}>
        {ready?.cut && <img src={ready.address} alt="Your logo" />}
      </Look>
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
  place: Pick<ComponentProps<typeof Popover>, 'anchor' | 'beside'>
  websites: Branded[]
  onChange: (id: string, logo: OwnLogo | undefined) => Promise<boolean> // false when it did not work
  brand: Brand // of the website you have open
  logoText?: LogoText
  onText: (text: LogoText) => void // the name beside it
  palette: Settings
  onPresets: (presets: string[]) => void
  onEdit: (id: string, fresh: boolean) => void // on a sheet of its own; fresh begins with an empty one
  onClose: () => void
}

/** The logos of all your websites. Choose one, and change it or make another. */
export function LogoCard({ place, websites, onChange, brand, logoText, onText, palette, onPresets, onEdit, onClose }: CardProps) {
  const [chosen, choose] = useState(() => websites.find((one) => one.isOpen)?.id)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [picture, setPicture] = useState<File | null>(null) // the one you picked, before you use it
  const input = useRef<HTMLInputElement>(null)
  const website = websites.find((one) => one.id === chosen) ?? websites[0]
  const { id, name, logo, isOpen } = website

  async function change(make: () => Promise<{ logo: OwnLogo; saved: boolean } | undefined>) {
    setBusy(true)
    setProblem('')
    try {
      const kept = await make()
      if (!(await onChange(id, kept?.logo))) setProblem('Your account can’t be reached, so nothing changed. Try again when you’re online.')
      else {
        setPicture(null)
        if (kept && !kept.saved) setProblem(NO_ROOM)
      }
    } catch {
      setProblem(NO_PICTURE)
    }
    setBusy(false)
  }

  const wrong = problem && (
    <p className="note wrong" role="alert">
      {problem}
    </p>
  )

  if (picture) {
    return (
      <Popover title="Your picture" {...place} width={336} onBack={() => setPicture(null)} onClose={onClose}>
        <FromPicture from={picture} name={name} busy={busy} onUse={(cut) => void change(() => keepLogo(cut))} />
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
        logo && <Shown logo={logo} closely />
      )}
      {isOpen && <NameBeside brand={brand} name={name} logoText={logoText} onText={onText} palette={palette} onPresets={onPresets} />}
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
        <button type="button" className="menu-row" disabled={busy} onClick={() => input.current?.click()}>
          <PictureIcon />
          {logo ? 'Replace with a picture' : 'Use a picture'}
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
          setProblem('')
          // An SVG is already as sharp as it gets, so there is nothing to choose.
          if (file.type === 'image/svg+xml') void change(async () => keepLogo(await cutLogo(file)))
          else setPicture(file)
        }}
      />
    </Popover>
  )
}

type NameProps = Pick<CardProps, 'brand' | 'logoText' | 'onText' | 'palette' | 'onPresets'> & { name: string }

/** A name next to the logo, in a font and a color of your own. You see it as it is on the website. */
function NameBeside({ brand, name, logoText, onText, palette, onPresets }: NameProps) {
  const { text, words, color } = brand
  const [draft, setDraft] = useState(text) // also while it is empty, or ends with a space
  const [on, setOn] = useState(text !== '')
  // The font and color follow the website until you choose them.
  const change = (part: Partial<LogoText>) => onText({ ...logoText, text: draft, ...part })
  const write = (next: string) => {
    setDraft(next)
    change({ text: next })
  }
  return (
    <>
      <div className={brand.dark ? 'brand-look on-dark' : 'brand-look'} aria-hidden="true">
        <BrandLook brand={brand} />
      </div>
      <button
        type="button"
        className="menu-row"
        role="switch"
        aria-checked={on}
        onClick={() => {
          setOn(!on)
          write(on ? '' : name)
        }}
      >
        Name beside it
        <span className="switch" />
      </button>
      {on && (
        <>
          <div className="field">
            <input aria-label="Name beside your logo" value={draft} maxLength={MOST_LOGO_TEXT} onChange={(event) => write(event.target.value)} />
          </div>
          <FontPicker words={words} onPick={(face) => change({ face })} />
          <WordColors color={color} palette={palette} onPick={(next) => change({ color: next })} onPresets={onPresets} />
        </>
      )}
    </>
  )
}

export function Shown({ logo, closely }: { logo: Branded['logo']; closely?: boolean }) {
  return logo ? <Kept logo={logo} closely={closely} /> : <div className="logo-shown none">No logo yet</div>
}

function Kept({ logo, closely }: { logo: NonNullable<Branded['logo']>; closely?: boolean }) {
  const address = usePicture(logo.file)
  const image = address && <img src={address} alt="Logo" />
  if (closely) return <Look dark={logo.light}>{image}</Look>
  return <div className={logo.light ? 'logo-shown on-dark' : 'logo-shown'}>{image}</div>
}

/** A logo that you can look at up close. */
function Look({ dark, busy, children }: { dark?: boolean; busy?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const closer = useCloser({ area: () => box.current, target: () => box.current?.querySelector('img'), twice: true })
  useEffect(() => {
    if (busy) closer.reset() // the next one starts whole
  }, [busy, closer])
  return (
    <div ref={box} className={`logo-shown large${dark ? ' on-dark' : ''}`} aria-busy={busy}>
      {children}
      <Zoom goal={closer.goal} onZoom={closer.zoomTo} label="How close you look" closer={STEPPED} />
    </div>
  )
}

type Ready = { from: unknown; logo: CutLogo | null; address: string } // no logo when it could not be made into one

/** A logo made of a file, with an address to show it. Undefined while it is not ready. */
function useCut(from: Blob | null | undefined): Ready | undefined {
  const [cut, setCut] = useState<Ready>()
  useEffect(() => {
    if (!from) return
    let here = true
    let address = ''
    cutLogo(from).then(
      (logo) => {
        if (!here) return
        address = URL.createObjectURL(logo.blob)
        setCut({ from, logo, address })
      },
      () => here && setCut({ from, logo: null, address }),
    )
    return () => {
      here = false
      URL.revokeObjectURL(address)
    }
  }, [from])
  return cut?.from === from ? cut : undefined
}

const FORMS = { svg: 'Sharp SVG', same: 'As it is' }

type PictureProps = { from: File; name: string; busy: boolean; onUse: (cut: CutLogo) => void }

/** A picture you picked: drawn again as an SVG, or as it is. You use the one you see. */
function FromPicture({ from, name, busy, onUse }: PictureProps) {
  const [traced, setTraced] = useState<Traced | null>() // null when there is nothing to draw again
  const [photo, setPhoto] = useState(false) // stays so, also once it is drawn
  const [open, setOpen] = useState(false) // whether you see through what lies around the logo
  const [chosen, choose] = useState<keyof typeof FORMS>()

  const anyway = photo && (chosen === 'svg' || !!traced) // once drawn, going back and forth starts nothing
  useEffect(() => {
    let here = true
    toSvg(from, anyway).then(
      (found) => {
        if (!here) return
        if (found === 'photo') return setPhoto(true)
        setTraced(found)
        setOpen(found.paper)
      },
      () => here && setTraced(null),
    )
    return () => void (here = false)
  }, [from, anyway])

  const svg = traced && ((open && traced.cut) || traced.whole)
  const file = useMemo(() => (svg ? new Blob([svg], { type: 'image/svg+xml' }) : null), [svg])
  const [drawn, same] = [useCut(file), useCut(from)]

  if (same && !same.logo) {
    return (
      <p className="note wrong" role="alert">
        {NO_PICTURE} Try another one.
      </p>
    )
  }
  const cannot = traced === null || drawn?.logo === null
  // A photo has too many colors to look good as an SVG.
  const form = cannot ? 'same' : (chosen ?? (photo ? 'same' : 'svg'))
  const ready = form === 'svg' ? drawn : same
  return (
    <>
      <Look dark={ready?.logo?.light ?? false} busy={!ready}>
        {ready ? <img src={ready.address} alt={FORMS[form]} /> : <p role="status">{form === 'svg' ? 'Drawing it again as shapes…' : 'Opening your picture…'}</p>}
      </Look>
      {!cannot && <Segments label="Use it as" options={FORMS} value={form} onChange={choose} />}
      {form === 'svg' && traced?.cut && (
        <button type="button" className="menu-row" role="switch" aria-checked={open} onClick={() => setOpen(!open)}>
          See-through background
          <span className="switch" />
        </button>
      )}
      <p className="note">
        {cannot
          ? 'There are no clear shapes on this one, so it stays a picture.'
          : form === 'same'
            ? 'Your own picture. A photo is the smallest file this way.'
            : photo
              ? 'Thousands of small shapes instead of pixels, so it stays sharp however close you look.'
              : 'Made of shapes instead of pixels, so it stays sharp at any size.'}
      </p>
      <button type="button" className="use-logo" disabled={!ready || busy} onClick={() => onUse(ready!.logo!)}>
        Use as my logo
      </button>
      {form === 'svg' && (
        <button type="button" className="menu-row as-file" disabled={!ready} onClick={() => saveFile(ready!.logo!.blob, `${plain(name)} logo.svg`)}>
          <DownloadIcon />
          Save the SVG file
        </button>
      )}
    </>
  )
}
