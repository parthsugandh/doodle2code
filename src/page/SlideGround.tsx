import { memo, type CSSProperties } from 'react'
import { PAGE_PARTS, type PagePart } from './parts'
import { Pot } from './Pot'
import './SlideGround.css'

const pieces = [
  { name: 'Tide mug', note: 'Speckled stoneware, 300 ml', shape: 'mug', glaze: 'sea' },
  { name: 'Dune bowl', note: 'Wide and shallow, for soup', shape: 'bowl', glaze: 'ash' },
  { name: 'Reed vase', note: 'Narrow, and a little crooked', shape: 'vase', glaze: 'rust' },
] as const

type Props = { ground: PagePart | 'empty'; height: number; onTap?: () => void }

/** What a slide shows before you draw on it: nothing, or a part of the sample website. */
export const SlideGround = memo(function SlideGround({ ground, height, onTap }: Props) {
  return (
    <div className="ground" style={{ '--height': `${height}px` } as CSSProperties} onClick={onTap}>
      {ground === 'top' && (
        <header className="sample-hero">
          <p className="sample-brand">Saltmarsh</p>
          <h1>Pots with the thumbprints left in</h1>
          <p className="sample-lead">Thrown, glazed and fired by two people in a shed by the sea.</p>
          <Pot shape="vase" glaze="sea" className="hero-pot" />
        </header>
      )}

      {ground === 'pieces' && (
        <section>
          <h2>{PAGE_PARTS.pieces}</h2>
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

      {ground === 'work' && (
        <section className="sample-dark">
          <h2>{PAGE_PARTS.work}</h2>
          <p>
            We dig some of our clay ourselves, mix our own glazes and fire the kiln once a month. No
            two pieces match, and we like it that way.
          </p>
        </section>
      )}

      {ground === 'visit' && (
        <section>
          <h2>{PAGE_PARTS.visit}</h2>
          <p>Open Saturdays, ten until four. The kettle is usually on.</p>
        </section>
      )}
    </div>
  )
})
