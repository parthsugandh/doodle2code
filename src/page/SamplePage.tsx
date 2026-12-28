import { memo } from 'react'
import { Pot } from './Pot'
import { PAGE_SECTIONS, type PageSection } from './sections'
import './SamplePage.css'

const pieces = [
  { name: 'Tide mug', note: 'Speckled stoneware, 300 ml', shape: 'mug', glaze: 'sea' },
  { name: 'Dune bowl', note: 'Wide and shallow, for soup', shape: 'bowl', glaze: 'ash' },
  { name: 'Reed vase', note: 'Narrow, and a little crooked', shape: 'vase', glaze: 'rust' },
] as const

type Props = {
  onTap?: () => void
  only?: PageSection | 'top' // for a small picture of one part
}

/** A made-up page to add things to. Later you can open your own. */
export const SamplePage = memo(function SamplePage({ onTap, only }: Props) {
  const shows = (part: Props['only']) => !only || only === part
  // A small picture must not take the real section's address.
  const address = (id: PageSection) => (only ? undefined : id)
  return (
    <div className="sample" onClick={onTap}>
      {shows('top') && (
        <header className="sample-hero">
          <p className="sample-brand">Saltmarsh</p>
          <h1>Pots with the thumbprints left in</h1>
          <p className="sample-lead">Thrown, glazed and fired by two people in a shed by the sea.</p>
          <Pot shape="vase" glaze="sea" className="hero-pot" />
        </header>
      )}

      {shows('pieces') && (
        <section id={address('pieces')}>
          <h2>{PAGE_SECTIONS.pieces}</h2>
          <ul className="sample-pieces">
            {pieces.map(({ name, note, shape, glaze }) => (
              <li key={name}>
                <Pot shape={shape} glaze={glaze} />
                <h3>{name}</h3>
                <p>{note}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {shows('work') && (
        <section id={address('work')} className="sample-dark">
          <h2>{PAGE_SECTIONS.work}</h2>
          <p>
            We dig some of our clay ourselves, mix our own glazes and fire the kiln once a month. No
            two pieces match, and we like it that way.
          </p>
        </section>
      )}

      {shows('visit') && (
        <section id={address('visit')} className="sample-visit">
          <h2>{PAGE_SECTIONS.visit}</h2>
          <p>Open Saturdays, ten until four. The kettle is usually on.</p>
        </section>
      )}
    </div>
  )
})
