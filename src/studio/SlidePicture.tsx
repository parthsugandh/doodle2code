import { memo } from 'react'
import { SlideGround } from '../page/SlideGround'
import type { Slide } from './site'
import type { Thing } from './things'
import { ThingCopy } from './ThingLook'

type Props = { slide: Slide; things: Thing[] } // all things; it shows the ones on this slide

const thingsOn = ({ slide, things }: Props) => things.filter((t) => t.slide === slide.id)

/** A slide, drawn very small. Only drawn again when something on that slide changed. */
export const SlidePicture = memo(
  function SlidePicture(props: Props) {
    return (
      <div className="miniature" inert>
        <SlideGround
          ground={props.slide.ground}
          height={props.slide.height}
          design={props.slide.design}
          backdrop={props.slide.backdrop}
          words={props.slide.words}
          pictures={props.slide.pictures}
        widths={props.slide.widths}
        />
        {thingsOn(props).map((thing) => (
          <ThingCopy key={thing.id} thing={thing} />
        ))}
      </div>
    )
  },
  (before, after) => {
    if (before.slide !== after.slide) return false
    if (before.things === after.things) return true
    const [a, b] = [thingsOn(before), thingsOn(after)]
    return a.length === b.length && a.every((thing, i) => thing === b[i])
  },
)
