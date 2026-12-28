import { memo } from 'react'
import './SamplePage.css'

type Props = { name: string; onTap?: () => void; onHome?: () => void }

/** A new page of the same website: its name at the top, and room for you to draw. */
export const BlankPage = memo(function BlankPage({ name, onTap, onHome }: Props) {
  return (
    <div className="sample sample-blank" onClick={onTap}>
      <header>
        <p className="sample-brand">
          {onHome ? (
            <button type="button" onClick={onHome}>
              Saltmarsh
            </button>
          ) : (
            'Saltmarsh'
          )}
        </p>
        <h1>{name || 'Untitled'}</h1>
      </header>
    </div>
  )
})
