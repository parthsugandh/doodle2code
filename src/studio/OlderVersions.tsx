import { useEffect, useState } from 'react'
import { Popover } from '../draw/Popover'
import { ChevronIcon } from './icons'
import { momentOf } from './moment'
import type { Site } from './site'
import { SlidePicture } from './SlidePicture'
import type { Version } from './sync'
import type { AccountView } from './useSync'

type Props = {
  anchor: DOMRect
  account: AccountView
  onBringBack: (old: Site) => void
  onBack: () => void
  onClose: () => void
}

const FAILED = 'Your account can’t be reached. Try again when you’re online.'

/** How the website on screen was before. Tap a moment to see it, and bring it back if you like. */
export function OlderVersions({ anchor, account, onBringBack, onBack, onClose }: Props) {
  const { onVersions } = account
  const [list, setList] = useState<Version[] | null>() // undefined while it is on its way
  const [chosen, setChosen] = useState<Version | null>(null)

  useEffect(() => {
    let here = true
    void onVersions().then((found) => here && setList(found))
    return () => {
      here = false
    }
  }, [onVersions])

  if (chosen) {
    return (
      <Look
        anchor={anchor}
        account={account}
        version={chosen}
        onBringBack={onBringBack}
        onBack={() => setChosen(null)}
        onClose={onClose}
      />
    )
  }
  return (
    <Popover title="Older versions" anchor={anchor} width={336} onBack={onBack} onClose={onClose}>
      {list?.length ? (
        <div className="moments">
          {daysOf(list).map(({ day, moments }) => (
            <section key={day}>
              <h3>{day}</h3>
              <ul className="websites">
                {moments.map(({ version, clock }) => (
                  <li key={version.id}>
                    <button type="button" className="moment" onClick={() => setChosen(version)}>
                      <b>{clock}</b>
                      <small>{version.slides === 1 ? '1 slide' : `${version.slides} slides`}</small>
                      <ChevronIcon />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="note" role="status">
          {list === undefined
            ? 'One moment…'
            : list === null
              ? FAILED
              : 'Nothing here yet. While you work, a version is kept every ten minutes, and you can go back to it here.'}
        </p>
      )}
    </Popover>
  )
}

function daysOf(list: Version[]) {
  const days: { day: string; moments: { version: Version; clock: string }[] }[] = []
  for (const version of list) {
    const { day, clock } = momentOf(version.saved)
    if (days.at(-1)?.day !== day) days.push({ day, moments: [] })
    days.at(-1)!.moments.push({ version, clock })
  }
  return days
}

type LookProps = Props & { version: Version }

/** One older version: all its slides, small, and the button that brings it back. */
function Look({ anchor, account, version, onBringBack, onBack, onClose }: LookProps) {
  const { onReadVersion, onKeepNow } = account
  const [site, setSite] = useState<Site | null>()
  const [step, setStep] = useState<'' | 'busy' | 'failed'>('')
  const { day, clock } = momentOf(version.saved)

  useEffect(() => {
    let here = true
    void onReadVersion(version.id).then((found) => here && setSite(found))
    return () => {
      here = false
    }
  }, [onReadVersion, version.id])

  async function bringBack(old: Site) {
    setStep('busy')
    // How it is now goes to your account first. Without that, nothing changes.
    if (await onKeepNow()) onBringBack(old)
    else setStep('failed')
  }

  return (
    <Popover title={`${day}, ${clock}`} anchor={anchor} width={336} onBack={onBack} onClose={onClose}>
      {site ? (
        <>
          <ul className="moment-slides" aria-label="Its slides">
            {site.slides.map((slide) => (
              <li key={slide.id} aria-label={slide.name}>
                <span className="template-picture">
                  <SlidePicture slide={slide} things={site.things} />
                </span>
              </li>
            ))}
          </ul>
          <div className="moment-back">
            <button type="button" className="go-back" disabled={step === 'busy'} onClick={() => void bringBack(site)}>
              {step === 'busy' ? 'One moment…' : 'Bring this back'}
            </button>
            <p className="note" role={step === 'failed' ? 'alert' : undefined}>
              {step === 'failed' ? FAILED : 'How it is now is kept in this list too.'}
            </p>
          </div>
        </>
      ) : (
        <p className="note" role="status">
          {site === undefined ? 'One moment…' : FAILED}
        </p>
      )}
    </Popover>
  )
}
