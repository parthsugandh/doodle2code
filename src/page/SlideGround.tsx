import { memo, type CSSProperties, type ReactNode } from 'react'
import { LinkTo } from '../studio/LinkTo'
import { PAGE_PARTS, type PagePart } from './parts'
import { Pot } from './Pot'
import './SlideGround.css'

const pieces = [
  { name: 'Tide mug', note: 'Speckled stoneware, 300 ml', shape: 'mug', glaze: 'sea' },
  { name: 'Dune bowl', note: 'Wide and shallow, for soup', shape: 'bowl', glaze: 'ash' },
  { name: 'Reed vase', note: 'Narrow, and a little crooked', shape: 'vase', glaze: 'rust' },
] as const

type Props = {
  ground: PagePart | 'empty'
  height: number
  links?: Record<string, string>
  onTap?: () => void
  onGo?: (slide: string) => void // only in the finished website, where links work
}

/** What a slide shows before you draw on it: nothing, or a part of the sample website. */
export const SlideGround = memo(function SlideGround(props: Props) {
  const { ground, height, links, onTap, onGo } = props
  /** Marks a part you can circle, and makes it a real link in the finished website. */
  const part = (id: string, name: string) => ({
    'data-part': id,
    'data-name': name,
    'data-linked': links?.[id] ? '' : undefined,
  })
  const linked = (id: string, content: ReactNode) =>
    links?.[id] && onGo ? (
      <LinkTo className="part-link" goesTo={links[id]} onGo={onGo}>
        {content}
      </LinkTo>
    ) : (
      content
    )
  return (
    <div className="ground" style={{ '--height': `${height}px` } as CSSProperties} onClick={onTap}>
      {ground === 'top' && (
        <header className="sample-hero">
          <p className="sample-brand" {...part('brand', 'Logo')}>
            {linked('brand', 'Saltmarsh')}
          </p>
          <h1 {...part('title', 'Heading')}>{linked('title', 'Pots with the thumbprints left in')}</h1>
          <p className="sample-lead" {...part('lead', 'Text')}>
            {linked('lead', 'Thrown, glazed and fired by two people in a shed by the sea.')}
          </p>
          <div className="hero-pot" {...part('pot', 'Vase')}>
            {linked('pot', <Pot shape="vase" glaze="sea" />)}
          </div>
        </header>
      )}

      {ground === 'pieces' && (
        <section>
          <h2 {...part('title', 'Heading')}>{linked('title', PAGE_PARTS.pieces)}</h2>
          <ul className="sample-pieces">
            {pieces.map(({ name, note, shape, glaze }) => (
              <li key={name} {...part(name, name)}>
                {linked(
                  name,
                  <>
                    <Pot shape={shape} glaze={glaze} />
                    <h3>{name}</h3>
                    <p>{note}</p>
                  </>,
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {ground === 'work' && (
        <section className="sample-dark">
          <h2 {...part('title', 'Heading')}>{linked('title', PAGE_PARTS.work)}</h2>
          <p {...part('text', 'Text')}>
            {linked(
              'text',
              'We dig some of our clay ourselves, mix our own glazes and fire the kiln once a month. No two pieces match, and we like it that way.',
            )}
          </p>
        </section>
      )}

      {ground === 'visit' && (
        <section>
          <h2 {...part('title', 'Heading')}>{linked('title', PAGE_PARTS.visit)}</h2>
          <p {...part('text', 'Text')}>
            {linked('text', 'Open Saturdays, ten until four. The kettle is usually on.')}
          </p>
        </section>
      )}
    </div>
  )
})
