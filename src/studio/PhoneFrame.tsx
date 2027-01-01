import { useEffect, useRef } from 'react'
import { Popover } from '../draw/Popover'
import { ChevronIcon } from './icons'
import { BRANDS, type Phone } from './phones'

/** The phone itself, behind the website: the screen with what its browser shows above and below a page. */
export function PhoneFrame({ phone }: { phone: Phone }) {
  const address = <span className="phone-address">doodle2code.app</span>
  const onTop = phone.camera === 'dot'
  return (
    <div className={`phone with-${phone.camera}`} aria-hidden="true">
      <div className="phone-above">
        <div className="phone-status">
          {phone.above > 20 && <span>9:41</span>}
          <i className="phone-camera" />
        </div>
        {onTop && address}
      </div>
      <div className="phone-below">
        {!onTop && address}
        {phone.camera !== 'none' && <i className="phone-line" />}
      </div>
    </div>
  )
}

/** Says which phone you see. Tap it to choose your own. */
export function PhoneButton({ phone, open, onOpen }: { phone: Phone; open: boolean; onOpen: (anchor: DOMRect) => void }) {
  return (
    <button
      type="button"
      className="which-phone glass"
      aria-label={`${phone.name}. Choose another phone`}
      aria-expanded={open}
      onClick={(event) => onOpen(event.currentTarget.getBoundingClientRect())}
    >
      {phone.name}
      <ChevronIcon />
    </button>
  )
}

type PickerProps = { anchor: DOMRect; phone: Phone; onPick: (name: string) => void; onClose: () => void }

export function PhonePicker({ anchor, phone, onPick, onClose }: PickerProps) {
  const now = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    now.current?.scrollIntoView({ block: 'center' }) // gives something back in newer browsers, which React must not get
  }, [])
  return (
    <Popover title="Your phone" anchor={anchor} width={330} overWebsite onClose={onClose}>
      <div className="phones">
        {BRANDS.map((brand) => (
          <section key={brand.name} aria-label={brand.name}>
            <h3>{brand.name}</h3>
            <div>
              {brand.phones.map(({ name }) => (
                <button
                  key={name}
                  ref={name === phone.name ? now : undefined}
                  type="button"
                  aria-label={name}
                  aria-pressed={name === phone.name}
                  onClick={() => onPick(name)}
                >
                  {name.replace(`${brand.name} `, '')}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Popover>
  )
}
