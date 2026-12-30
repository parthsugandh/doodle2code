import { useEffect, useState } from 'react'
import type { Site } from './site'
import { printOf, type ChatCard } from './sync'

type Props = {
  site: Site
  title: string
  onReady: (card: ChatCard) => Promise<void>
}

const VERSION = 1 // one more when the same slide should get another picture

/** Draws a picture of your first slide, for chat apps. */
async function makeCard(site: Site): Promise<ChatCard> {
  const [first] = site.slides
  const things = site.things.filter((thing) => thing.slide === first.id)
  const [{ drawPicture }, print] = await Promise.all([import('../code/picture'), printOf({ slides: [first], things, version: VERSION } as unknown as Site)])
  return { print: print.slice(0, 12), ...(await drawPicture(site)) }
}

/** What someone sees in a chat when you send them the link. */
export function ChatPreview({ site, title, onReady }: Props) {
  const [card, setCard] = useState<{ picture: string; about: string | undefined } | 'none'>()
  useEffect(() => {
    let here = true
    let picture: string | undefined
    makeCard(site).then(
      (made) => {
        void onReady(made) // also when you closed the window by now
        if (!here) return
        picture = URL.createObjectURL(made.file)
        setCard({ picture, about: made.about })
      },
      () => here && setCard('none'),
    )
    return () => {
      here = false
      if (picture) URL.revokeObjectURL(picture)
    }
  }, [site, onReady])
  const isOurs = card === 'none'

  return (
    <figure className="chat-preview" aria-busy={!card}>
      <figcaption>In a chat it looks like this</figcaption>
      <div className="chat-card">
        {card ? <img src={isOurs ? '/share.jpg' : card.picture} alt={isOurs ? 'The doodle2code picture' : 'Your first slide'} /> : <span className="chat-wait" />}
        <strong>{title}</strong>
        <span>{(card && !isOurs && card.about) || 'Made with Doodle2Code'}</span>
        <small>doodle2code.app</small>
      </div>
    </figure>
  )
}
