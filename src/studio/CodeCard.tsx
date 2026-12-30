import { useEffect, useMemo, useRef, useState } from 'react'
import { highlight } from '../code/highlight'
import type { Code } from '../code/website'
import { Popover } from '../draw/Popover'
import { plain, saveFile } from './saveFile'
import type { Site } from './site'

type Props = {
  anchor: DOMRect
  site: Site
  name: string
  onBack: () => void
  onClose: () => void
}

const MOST = 40_000 // letters to show; drawings can be far longer, and nobody reads those here
const THANKS = 2000 // ms

/** The website as real files: read them, copy one, or take them all with you. */
export function CodeCard({ anchor, site, name, onBack, onClose }: Props) {
  const [code, setCode] = useState<Code | null>(null)
  const [open, setOpen] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [copied, setCopied] = useState(false)
  // Behind this window nothing changes, so it is written once.
  const first = useRef({ site, name })

  useEffect(() => {
    let here = true
    const { site, name } = first.current
    import('../code/website')
      .then(({ writeCode }) => writeCode(site, name))
      .then(
        (written) => here && setCode(written),
        () => here && setFailed(true),
      )
    return () => void (here = false)
  }, [])

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), THANKS)
    return () => clearTimeout(timer)
  }, [copied])

  const file = code?.files[open]
  const bits = useMemo(() => file && highlight(file.text.slice(0, MOST), file.name), [file])

  async function copy() {
    try {
      await navigator.clipboard.writeText(file!.text)
      setCopied(true)
    } catch {
      setFailed(true)
    }
  }

  async function download() {
    setBusy(true)
    setFailed(false)
    try {
      saveFile(await code!.pack(), `${plain(name)}.zip`)
    } catch {
      setFailed(true)
    }
    setBusy(false)
  }

  return (
    <Popover title="Your code" anchor={anchor} width={Math.min(720, innerWidth - 32)} overWebsite onBack={onBack} onClose={onClose}>
      <div className="code">
        <div className="code-files" role="group" aria-label="Files">
          {code?.files.map(({ name: title }, i) => (
            <button
              key={title}
              type="button"
              aria-pressed={i === open}
              onClick={() => {
                setOpen(i)
                setCopied(false)
              }}
            >
              {title}
            </button>
          ))}
        </div>
        <pre key={file?.name} tabIndex={0} aria-label={file?.name} aria-busy={!code && !failed}>
          <code>
            {bits?.map(({ text, is }, i) => (is === 'plain' ? text : <span key={i} className={`code-${is}`}>{text}</span>))}
            {file && file.text.length > MOST && <span className="code-note">{'\n\n'}The rest is in the file itself.</span>}
          </code>
        </pre>
      </div>
      {failed && (
        <p className="note wrong" role="alert">
          That did not work. Check your internet and try again.
        </p>
      )}
      {code && code.missing > 0 && (
        <p className="note wrong">
          {code.missing === 1 ? 'One picture is' : `${code.missing} pictures are`} not on this device, so the files come without.
        </p>
      )}
      <div className="share-ways">
        <button type="button" disabled={!code} aria-live="polite" onClick={() => void copy()}>
          {copied ? 'Copied' : 'Copy this file'}
        </button>
        <button type="button" className="share-copy" disabled={!code || busy} aria-busy={busy} onClick={() => void download()}>
          {busy ? 'Packing…' : 'Download everything'}
        </button>
      </div>
      <p className="note">Unpack the ZIP and open index.html. It works on any web host, and it’s yours to change.</p>
    </Popover>
  )
}
