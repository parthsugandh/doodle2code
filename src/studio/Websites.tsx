import { useEffect, useRef, useState } from 'react'
import { CheckIcon, DeleteIcon, LogoIcon, PencilIcon, SampleIcon, TemplateIcon } from './icons'

export type Listed = {
  id: string
  name: string
  note: string // what is said under the name
  isOpen: boolean
  onRemove?: () => Promise<boolean> // false when it did not work
}

type Props = {
  list: Listed[]
  onOpen?: (id: string) => void
  onRename: (id: string, name: string) => Promise<boolean>
  onLogo?: () => void // of the website that is open
  onEmpty: () => void
  onSample: () => void
}

/** Your websites: open one, give it another name, delete it, or begin a new one. */
export function Websites({ list, onOpen, onRename, onLogo, onEmpty, onSample }: Props) {
  return (
    <>
      <ul className="websites">
        {list.map((site) => (
          <Website
            key={site.id}
            site={site}
            onOpen={() => onOpen?.(site.id)}
            onRename={(name) => onRename(site.id, name)}
            onLogo={site.isOpen ? onLogo : undefined}
          />
        ))}
      </ul>
      <h3>Create new</h3>
      <div className="menu-tiles">
        <button type="button" onClick={onEmpty}>
          <TemplateIcon />
          From a template
        </button>
        <button type="button" onClick={onSample}>
          <SampleIcon />
          From the sample
        </button>
      </div>
    </>
  )
}

const TWICE = 400 // ms; a double tap on the bin is not a yes

type WebsiteProps = { site: Listed; onOpen: () => void; onRename: (name: string) => Promise<boolean>; onLogo?: () => void }

function Website({ site: { name, note, isOpen, onRemove }, onOpen, onRename, onLogo }: WebsiteProps) {
  const [step, setStep] = useState<'' | 'name' | 'sure' | 'busy' | 'failed'>('')

  // A tap anywhere else means no. Losing the focus would not do: in Safari a button never has it,
  // so pressing this one would already count as leaving it.
  const sure = useRef<HTMLButtonElement>(null)
  const asked = useRef(0)
  useEffect(() => {
    if (step !== 'sure') return
    asked.current = performance.now()
    const down = ({ target }: PointerEvent) => !sure.current?.contains(target as Node) && setStep('')
    addEventListener('pointerdown', down, { capture: true })
    return () => removeEventListener('pointerdown', down, { capture: true })
  }, [step])

  async function finish(work: Promise<boolean>) {
    setStep('busy')
    setStep((await work) ? '' : 'failed')
  }

  if (step === 'name') {
    const rename = (typed: string) => {
      const next = typed.trim()
      if (next && next !== name) void finish(onRename(next))
      else setStep('')
    }
    return (
      <li>
        <form
          className="website-rename"
          onSubmit={(event) => {
            event.preventDefault()
            rename(String(new FormData(event.currentTarget).get('name')))
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            event.nativeEvent.stopPropagation() // it would close the whole menu
            setStep('')
          }}
        >
          <input
            name="name"
            aria-label="Name of your website"
            defaultValue={name}
            maxLength={60}
            autoComplete="off"
            enterKeyHint="done"
            ref={(input) => input?.select()}
          />
          <button type="submit" className="website-tool" aria-label="Save the name">
            <CheckIcon />
          </button>
        </form>
      </li>
    )
  }

  return (
    <li>
      <button
        type="button"
        className="website-name"
        aria-current={isOpen || undefined}
        disabled={isOpen || step === 'busy'}
        onClick={onOpen}
      >
        <b>{name}</b>
        <small role={step === 'failed' ? 'alert' : undefined}>
          {step === 'failed' ? 'That did not work. Try again.' : step === 'busy' ? 'One moment…' : note}
        </small>
      </button>
      {step === 'sure' ? (
        <button
          ref={sure}
          type="button"
          className="website-delete"
          aria-label={`Really delete ${name}`}
          autoFocus
          onClick={() => performance.now() - asked.current > TWICE && void finish(onRemove!())}
        >
          Delete?
        </button>
      ) : (
        <>
          {onLogo && (
            <button type="button" className="website-tool" aria-label={`Logo of ${name}`} onClick={onLogo}>
              <LogoIcon />
            </button>
          )}
          <button
            type="button"
            className="website-tool"
            aria-label={`Rename ${name}`}
            disabled={step === 'busy'}
            onClick={() => setStep('name')}
          >
            <PencilIcon />
          </button>
          {onRemove && (
            <button
              type="button"
              className="website-tool danger"
              aria-label={`Delete ${name}`}
              disabled={step === 'busy'}
              onClick={() => setStep('sure')}
            >
              <DeleteIcon />
            </button>
          )}
        </>
      )}
    </li>
  )
}
