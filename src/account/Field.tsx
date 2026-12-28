import { useId, useState } from 'react'

type Props = {
  label: string
  name: string
  type: 'email' | 'password'
  autoComplete: string
  value: string
  hint?: string
  problem: string | null
  onChange: (value: string) => void
}

/** A labelled box to type in, with what is wrong right below it. A password can be shown. */
export function Field({ label, name, type, autoComplete, value, hint, problem, onChange }: Props) {
  const id = useId()
  const [shown, setShown] = useState(false)
  const about = problem ?? hint
  return (
    <div className={problem ? 'field wrong' : 'field'}>
      <label htmlFor={id}>{label}</label>
      <div className="box">
        <input
          id={id}
          name={name}
          type={shown ? 'text' : type}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          aria-invalid={problem !== null}
          aria-describedby={about ? `${id}-about` : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {type === 'password' && (
          <button type="button" aria-pressed={shown} aria-label="Show password" onClick={() => setShown(!shown)}>
            {shown ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {about && (
        <p id={`${id}-about`} className="about">
          {about}
        </p>
      )}
    </div>
  )
}
