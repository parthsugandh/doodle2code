import icon from '../assets/icon.svg'
import logo from '../assets/logo.svg'

/** On a phone or an upright iPad there is only room for the "d". The same width as in studio.css. */
export function Logo({ alt }: { alt: string }) {
  return (
    <picture>
      <source media="(max-width: 859px)" srcSet={icon} />
      <img src={logo} alt={alt} />
    </picture>
  )
}
