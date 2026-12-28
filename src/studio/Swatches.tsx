type Props = { label: string; colors: string[]; value: string; onPick: (color: string) => void }

/** A row of colors where one is on. */
export function Swatches({ label, colors, value, onPick }: Props) {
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
    </div>
  )
}
