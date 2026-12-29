import { useState } from 'react'
import { CheckIcon, DeleteIcon, PencilIcon, SampleIcon, TemplateIcon } from './icons'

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
  onEmpty: () => void
  onSample: () => void
}

/** Your websites: open one, give it another name, delete it, or begin a new one. */
export function Websites({ list, onOpen, onRename, onEmpty, onSample }: Props) {
  return (
    <>
      <ul className="websites">
        {list.map((site) => (
          <Website
            key={site.id}
            site={site}
            onOpen={() => onOpen?.(site.id)}
            onRename={(name) => onRename(site.id, name)}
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

type WebsiteProps = { site: Listed; onOpen: () => void; onRename: (name: string) => Promise<boolean> }

function Website({ site: { name, note, isOpen, onRemove }, onOpen, onRename }: WebsiteProps) {
  const [step, setStep] = useState<'' | 'name' | 'sure' | 'busy' | 'failed'>('')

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
          type="button"
          className="website-delete"
          aria-label={`Really delete ${name}`}
          autoFocus
          onBlur={() => setStep((now) => (now === 'sure' ? '' : now))}
          onClick={() => void finish(onRemove!())}
        >
          Delete?
        </button>
      ) : (
        <>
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
