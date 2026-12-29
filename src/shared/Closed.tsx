import type { ReactNode } from 'react'
import './shared.css'

/** What you see when there is no website to show. */
export function Closed({ title, more, children }: { title: string; more: string; children: ReactNode }) {
  return (
    <main className="closed">
      <h1>{title}</h1>
      <p>{more}</p>
      {children}
    </main>
  )
}
