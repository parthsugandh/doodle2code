import { useEffect, useState } from 'react'
import { Popover } from '../draw/Popover'
import { momentOf } from './moment'
import type { Site } from './site'
import { SlidePicture } from './SlidePicture'
import type { Older } from './sync'
import type { AccountView } from './useSync'

type Props = {
  anchor: DOMRect
  account: AccountView
  onBringBack: (old: Site) => void
  onBack: () => void
  onClose: () => void
}

const FAILED = 'Your account can’t be reached. Try again when you’re online.'
const NOTHING = 'Nothing here yet. How your website was is kept when you come back to it after a break, and just before you delete a slide.'

/** How the website on screen was before: all its slides, small, and the button that brings it back. */
export function OlderVersion({ anchor, account, onBringBack, onBack, onClose }: Props) {
  const { onOlder, onKeepNow } = account
  const [old, setOld] = useState<Older<Site> | null | 'failed'>() // undefined while it is on its way
  const [step, setStep] = useState<'' | 'busy' | 'failed'>('')

  useEffect(() => {
    let here = true
    void onOlder()
      .catch(() => 'failed' as const)
      .then((found) => here && setOld(found))
    return () => {
      here = false
    }
  }, [onOlder])

  async function bringBack(site: Site) {
    setStep('busy')
    // How it is now goes to your account first. Without that, nothing changes.
    if (await onKeepNow()) onBringBack(site)
    else setStep('failed')
  }

  if (!old || old === 'failed') {
    return (
      <Popover title="Older version" anchor={anchor} width={336} onBack={onBack} onClose={onClose}>
        <p className="note" role="status">
          {old === undefined ? 'One moment…' : old === null ? NOTHING : FAILED}
        </p>
      </Popover>
    )
  }
  const { slides, things } = old.site
  return (
    <Popover title={momentOf(old.at)} anchor={anchor} width={336} onBack={onBack} onClose={onClose}>
      <ul className="older-slides" aria-label="Its slides">
        {slides.map((slide) => (
          <li key={slide.id} aria-label={slide.name}>
            <span className="template-picture">
              <SlidePicture slide={slide} things={things} />
            </span>
          </li>
        ))}
      </ul>
      <div className="older-back">
        <button type="button" className="go-back" disabled={step === 'busy'} onClick={() => void bringBack(old.site)}>
          {step === 'busy' ? 'One moment…' : 'Bring this back'}
        </button>
        <p className="note" role={step === 'failed' ? 'alert' : undefined}>
          {step === 'failed' ? FAILED : 'How it is now is kept here instead.'}
        </p>
      </div>
    </Popover>
  )
}
