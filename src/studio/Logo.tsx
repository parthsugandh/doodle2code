import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import icon from '../assets/icon.svg'
import logo from '../assets/logo.svg'
import { SHAPES } from '../mosaic/shapes'
import type { Brand } from './brand'
import { fontStyle } from './fonts'
import { shapeOf, type OwnLogo } from './ownLogo'
import { usePicture } from './pictures'

/** On a phone or an upright iPad there is only room for the "d". The same width as in studio.css. */
export function Logo({ alt }: { alt: string }) {
  return (
    <picture>
      <source media="(max-width: 859px)" srcSet={icon} />
      <img src={logo} alt={alt} />
    </picture>
  )
}

type OwnBrandProps = {
  brand: Brand
  name: string // of the website, for whoever cannot see the logo
  first: string // the slide it goes to
  onGo: (slide: string) => void
}

/** The logo of the finished website itself. As on any website, it goes to the first page. */
export function OwnBrand({ brand, name, first, onGo }: OwnBrandProps) {
  const own = useRef<HTMLAnchorElement>(null)
  // What is beside it starts where it ends.
  useLayoutEffect(() => {
    const element = own.current!
    const studio = element.closest<HTMLElement>('.studio')!
    const observer = new ResizeObserver(() => studio.style.setProperty('--brand', `${element.offsetWidth}px`))
    studio.style.setProperty('--brand', `${element.offsetWidth}px`)
    observer.observe(element)
    return () => {
      observer.disconnect()
      studio.style.removeProperty('--brand')
    }
  }, [])
  return (
    <a
      ref={own}
      className={brand.dark ? 'brand own glass on-dark' : 'brand own glass'}
      href={`#${first}`}
      draggable={false}
      aria-label={`${name}, first page`}
      onClick={(event) => {
        event.preventDefault()
        onGo(first)
      }}
    >
      <BrandLook brand={brand} />
    </a>
  )
}

/** A logo with the name beside it. */
export function BrandLook({ brand }: { brand: Brand }) {
  const { logo, mark, text, words, color } = brand
  return (
    <>
      {logo ? <LogoPicture logo={logo} /> : (
        <svg className="mark" viewBox="0 0 100 100" aria-hidden="true">
          <path d={SHAPES.flower} fill={mark} />
        </svg>
      )}
      {text && <span style={{ ...fontStyle(words), lineHeight: undefined, color }}>{text}</span>}
    </>
  )
}

function LogoPicture({ logo }: { logo: OwnLogo }) {
  const address = usePicture(logo.file)
  return address && <img src={address} alt="" draggable={false} style={shapeOf(logo)} />
}

/** Under every page of a finished website. */
export function MadeWith({ onClick }: { onClick?: (event: MouseEvent) => void }) {
  return (
    <a className="made-with" href="/" onClick={onClick}>
      <img src={icon} alt="" />
      Made with Doodle2Code
    </a>
  )
}
