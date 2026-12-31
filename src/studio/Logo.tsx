import type { MouseEvent } from 'react'
import icon from '../assets/icon.svg'
import logo from '../assets/logo.svg'
import type { OwnLogo } from './ownLogo'
import { usePicture } from './pictures'

/** On a phone or an upright iPad there is only room for the "d". The same width as in studio.css. */
export function Logo({ alt, small }: { alt: string; small?: boolean }) {
  return (
    <picture>
      <source media={small ? 'all' : '(max-width: 859px)'} srcSet={icon} />
      <img src={logo} alt={alt} />
    </picture>
  )
}

type OwnBrandProps = {
  logo: OwnLogo
  name: string // of the website, for whoever cannot see the logo
  first: string // the slide it goes to
  onGo: (slide: string) => void
}

/** Your logo on the finished website. As on any website, it goes to the first page. */
export function OwnBrand({ logo, name, first, onGo }: OwnBrandProps) {
  const address = usePicture(logo.file)
  return (
    <a
      className={logo.light ? 'brand own glass on-dark' : 'brand own glass'}
      href={`#${first}`}
      draggable={false}
      onClick={(event) => {
        event.preventDefault()
        onGo(first)
      }}
    >
      {address === null ? <span>{name}</span> : <img src={address} alt={`${name}, first page`} draggable={false} />}
    </a>
  )
}

/** Under every page of a website with its own logo. */
export function MadeWith({ onClick }: { onClick?: (event: MouseEvent) => void }) {
  return (
    <a className="made-with" href="/" onClick={onClick}>
      <img src={icon} alt="" />
      Made with Doodle2Code
    </a>
  )
}
