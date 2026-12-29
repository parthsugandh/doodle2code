import { PageFrame } from '../page/PageFrame'
import { SlideGround } from '../page/SlideGround'
import type { Slide } from './site'
import type { Thing } from './things'
import { ThingView } from './ThingView'

type Props = { slides: Slide[]; things: Thing[]; onGo: (slide: string) => void }

const nothing = () => {}

/** One web page of the finished website: its slides, joined without a gap. */
export function Website({ slides, things, onGo }: Props) {
  return (
    <PageFrame>
      {slides.map((slide) => (
        <section key={slide.id} id={slide.id} className="slide" aria-label={slide.name}>
          <SlideGround ground={slide.ground} height={slide.height} design={slide.design} backdrop={slide.backdrop} links={slide.links}
            words={slide.words}
            pictures={slide.pictures}
            onGo={onGo}
          />
          {things
            .filter((thing) => thing.slide === slide.id)
            .map((thing) => (
              <ThingView
                key={thing.id}
                thing={thing}
                trying
                chosen={false}
                drawing={false}
                linkName={null}
                onGo={onGo}
                onChoose={nothing}
                onChange={nothing}
                onPull={nothing}
              />
            ))}
        </section>
      ))}
    </PageFrame>
  )
}
