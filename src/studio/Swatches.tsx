type Props = {
  label: string
  colors: string[]
  value: string
  onPick: (color: string) => void
  more?: boolean // every other color is open
  onMore?: (anchor: DOMRect) => void // opens every other color
}

/** A row of colors where one is on. */
export function Swatches({ label, colors, value, more, onPick, onMore }: Props) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {[...new Set(colors)].map((color) => (
        <button
          key={color}
          type="button"
          className="chip"
          aria-label={color}
          aria-pressed={color === value}
          onClick={() => onPick(color)}
        >
          <span style={{ background: color }} />
        </button>
      ))}
      {onMore && (
        <button
          type="button"
          className="chip more"
          aria-label="More colors"
          aria-expanded={more}
          onClick={(event) => onMore(event.currentTarget.getBoundingClientRect())}
        >
          <span className="rainbow" />
        </button>
      )}
    </div>
  )
}
