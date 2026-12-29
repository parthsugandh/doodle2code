import { memo, type CSSProperties, type ReactNode } from 'react'
import { LinkTo } from '../studio/LinkTo'
import { paletteOf, type Design } from '../studio/designs'
import { Photo } from '../studio/Photo'
import { PAGE_PARTS, type PagePart } from './parts'
import { Scene, Tower } from './Scene'
import { SlideArt } from './SlideArt'
import './SlideGround.css'

// The ids are from an older sample. They have to stay: saved websites keep your words and pictures by them.
const services = [
  {
    id: 'Tide mug',
    name: 'Strategy',
    note: 'A clear plan from the start',
    scene: 'steps',
  },
  {
    id: 'Dune bowl',
    name: 'Design',
    note: 'Easy to read, easy to use',
    scene: 'arches',
  },
  {
    id: 'Reed vase',
    name: 'Development',
    note: 'Fast, reliable, ready to grow',
    scene: 'blocks',
  },
] as const

type Props = {
  ground: PagePart | 'empty'
  height: number
  design?: Design
  backdrop?: string // your own template instead
  links?: Record<string, string>
  words?: Record<string, string> // instead of the sample's own
  pictures?: Record<string, string>
  phone?: boolean // a narrow slide, where the sample's parts go below each other
  added?: ReactNode // there, what you put on the sample gets a place between its own parts
  onTap?: (x: number, y: number) => void // only while you make the website; where on the screen
  onGo?: (slide: string) => void // only in the finished website, where links work
}

/** What a slide shows before you draw on it: nothing, the background of its template, or a part of the sample website. */
export const SlideGround = memo(function SlideGround(props: Props) {
  const { ground, height, design, backdrop, links, words, pictures, phone, added, onTap, onGo } = props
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
    <div
      className={phone ? 'ground on-phone' : 'ground'}
      style={{ '--height': `${height}px`, background: design && paletteOf(design).paper } as CSSProperties}
      onClick={(event) => onTap?.(event.clientX, event.clientY)}
    >
      {backdrop && <Photo className="backdrop" file={backdrop} about="" />}
      {ground === 'empty' && design && !backdrop && <SlideArt design={design} height={height} phone={phone} />}

      {ground === 'top' && (
        <header className="sample-hero">
          <p className="sample-brand" {...part('brand', 'Logo')} {...change('brand', 'Logo')}>
            {linked('brand', say('brand', 'Your brand'))}
          </p>
          <h1 {...part('title', 'Heading')} {...change('title', 'Heading')}>
            {linked('title', say('title', 'We help your business grow online'))}
          </h1>
          <p className="sample-lead" {...part('lead', 'Text')} {...change('lead', 'Text')}>
            {linked('lead', say('lead', 'Strategy, design and development from one experienced team.'))}
          </p>
          {added}
          <div className="hero-picture" {...part('pot', 'Picture')} {...change('pot', 'Picture', 'picture')}>
            {linked('pot', picture('pot', say('title', ''), <Tower />))}
          </div>
        </header>
      )}

      {ground === 'pieces' && (
        <section>
          <h2 {...part('title', 'Heading')} {...change('title', 'Heading')}>
            {linked('title', say('title', PAGE_PARTS.pieces))}
          </h2>
          <ul className="sample-pieces">
            {services.map(({ id, name, note, scene }) => (
              <li key={id} {...part(id, name)}>
                {linked(
                  id,
                  <>
                    <div className="piece-picture" {...change(`${id}/picture`, 'Picture', 'picture')}>
                      {picture(`${id}/picture`, say(`${id}/name`, name), <Scene of={scene} />)}
                    </div>
                    <h3 {...change(`${id}/name`, 'Name')}>{say(`${id}/name`, name)}</h3>
                    <p {...change(`${id}/note`, 'Text')}>{say(`${id}/note`, note)}</p>
                  </>,
                )}
              </li>
            ))}
          </ul>
          {added}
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
                'We are a small team of designers and engineers. You work directly with the people who build your website, from the first idea to launch.',
              ),
            )}
          </p>
          {added}
        </section>
      )}

      {ground === 'visit' && (
        <section>
          <h2 {...part('title', 'Heading')} {...change('title', 'Heading')}>
            {linked('title', say('title', PAGE_PARTS.visit))}
          </h2>
          <p {...part('text', 'Text')} {...change('text', 'Text')}>
            {linked('text', say('text', 'Tell us about your project. We reply within one working day.'))}
          </p>
          {added}
        </section>
      )}
    </div>
  )
})
