import { COLOR, SHAPES } from '../mosaic/shapes'
import { Closed } from './Closed'

/** For an address that is none of ours, and no short name of a shared website. */
export function NotFound() {
  return (
    <Closed
      title="Page not found"
      more="Check the address for a typing mistake. If someone sent you this link, their website may not be shared anymore."
      picture={
        <div className="four" aria-hidden="true">
          <i style={{ background: COLOR.blue, color: COLOR.white }}>4</i>
          <i style={{ background: COLOR.sun }}>
            <svg viewBox="0 0 100 100">
              <path fill={COLOR.rose} d={SHAPES.flower} />
            </svg>
          </i>
          <i style={{ background: COLOR.mint }}>4</i>
        </div>
      }
    >
      <a href="/">Go to the front page</a>
    </Closed>
  )
}
