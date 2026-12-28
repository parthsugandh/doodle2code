import { memo, type CSSProperties, type ReactNode } from 'react'
import { LinkTo } from '../studio/LinkTo'
import { Photo } from '../studio/Photo'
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
  words?: Record<string, string> // instead of the sample's own
  pictures?: Record<string, string>
  onTap?: (x: number, y: number) => void // only while you make the website; where on the screen
  onGo?: (slide: string) => void // only in the finished website, where links work
}

/** What a slide shows before you draw on it: nothing, or a part of the sample website. */
export const SlideGround = memo(function SlideGround(props: Props) {
  const { ground, height, links, words, pictures, onTap, onGo } = props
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
  const say = (id: string, text: string) => words?.[id] ?? text
  /** Marks something you can change with a tap. Emptied, it leaves a mark to find it by. */
  const change = (id: string, name: string, kind: 'words' | 'picture' = 'words') => ({
    'data-change': id,
    'data-kind': kind,
    'data-called': name,
    'data-empty': onTap && (kind === 'words' ? words : pictures)?.[id] === '' ? name : undefined,
  })
  const picture = (id: string, about: string, sample: ReactNode) => {
    const yours = pictures?.[id]
    if (yours === undefined) return sample
    return yours && <Photo file={yours} about={about} />
  }
  return (
    <div className="ground" style={{ '--height': `${height}px` } as CSSProperties} onClick={(event) => onTap?.(event.clientX, event.clientY)}>
      {ground === 'top' && (
        <header className="sample-hero">
          <p className="sample-brand" {...part('brand', 'Logo')} {...change('brand', 'Logo')}>
            {linked('brand', say('brand', 'Saltmarsh'))}
          </p>
          <h1 {...part('title', 'Heading')} {...change('title', 'Heading')}>
            {linked('title', say('title', 'Pots with the thumbprints left in'))}
          </h1>
          <p className="sample-lead" {...part('lead', 'Text')} {...change('lead', 'Text')}>
            {linked('lead', say('lead', 'Thrown, glazed and fired by two people in a shed by the sea.'))}
          </p>
          <div className="hero-pot" {...part('pot', 'Vase')} {...change('pot', 'Picture', 'picture')}>
            {linked('pot', picture('pot', say('title', ''), <Pot shape="vase" glaze="sea" />))}
          </div>
        </header>
      )}

      {ground === 'pieces' && (
        <section>
          <h2 {...part('title', 'Heading')} {...change('title', 'Heading')}>
            {linked('title', say('title', PAGE_PARTS.pieces))}
          </h2>
          <ul className="sample-pieces">
            {pieces.map(({ name, note, shape, glaze }) => (
              <li key={name} {...part(name, name)}>
                {linked(
                  name,
                  <>
                    <div className="piece-picture" {...change(`${name}/picture`, 'Picture', 'picture')}>
                      {picture(`${name}/picture`, say(`${name}/name`, name), <Pot shape={shape} glaze={glaze} />)}
                    </div>
                    <h3 {...change(`${name}/name`, 'Name')}>{say(`${name}/name`, name)}</h3>
                    <p {...change(`${name}/note`, 'Text')}>{say(`${name}/note`, note)}</p>
                  </>,
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {ground === 'work' && (
        <section className="sample-dark">
          <h2 {...part('title', 'Heading')} {...change('title', 'Heading')}>
            {linked('title', say('title', PAGE_PARTS.work))}
          </h2>
          <p {...part('text', 'Text')} {...change('text', 'Text')}>
            {linked(
              'text',
              say(
                'text',
                'We dig some of our clay ourselves, mix our own glazes and fire the kiln once a month. No two pieces match, and we like it that way.',
              ),
            )}
          </p>
        </section>
      )}

      {ground === 'visit' && (
        <section>
          <h2 {...part('title', 'Heading')} {...change('title', 'Heading')}>
            {linked('title', say('title', PAGE_PARTS.visit))}
          </h2>
          <p {...part('text', 'Text')} {...change('text', 'Text')}>
            {linked('text', say('text', 'Open Saturdays, ten until four. The kettle is usually on.'))}
          </p>
        </section>
      )}
    </div>
  )
})
