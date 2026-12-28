import type { AnchorHTMLAttributes } from 'react'
import { isWeb } from './links'

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & {
  goesTo: string
  onGo: (slide: string) => void
}

/** A real link. The web opens in a new tab, so that you never lose the website you are making. */
export function LinkTo({ goesTo, onGo, onClick, children, ...rest }: Props) {
  const web = isWeb(goesTo)
  return (
    <a
      {...rest}
      draggable={false}
      href={web ? goesTo : `#${goesTo}`}
      {...(web && { target: '_blank', rel: 'noopener noreferrer' })}
      onClick={(event) => {
        onClick?.(event)
        if (web) return
        event.preventDefault()
        onGo(goesTo)
      }}
    >
      {children}
    </a>
  )
}
