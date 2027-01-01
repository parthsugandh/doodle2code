import type { ReactNode } from 'react'
import './shared.css'

type Props = { title: string; more: string; picture?: ReactNode; children: ReactNode }

/** What you see when there is no website to show. */
export function Closed({ title, more, picture, children }: Props) {
  return (
    <main className="closed">
      {picture}
      <h1>{title}</h1>
      <p>{more}</p>
      {children}
    </main>
  )
}
