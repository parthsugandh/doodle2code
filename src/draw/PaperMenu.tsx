import { Popover } from './Popover'
import { PAPER_COLORS, PAPER_PATTERNS, type Paper } from './settings'

type Props = { x: number; paper: Paper; onPick: (paper: Paper) => void; onClose: () => void }

export function PaperMenu({ x, paper, onPick, onClose }: Props) {
  const colors = Object.keys(PAPER_COLORS) as Paper['color'][]
  const patterns = Object.keys(PAPER_PATTERNS) as Paper['pattern'][]
  return (
    <Popover title="Paper" x={x} width={300} onClose={onClose}>
      <div className="papers">
        {patterns.flatMap((pattern) =>
          colors.map((color) => (
            <button
              key={color + pattern}
              type="button"
              aria-label={`${PAPER_COLORS[color]}, ${PAPER_PATTERNS[pattern]}`}
              aria-pressed={color === paper.color && pattern === paper.pattern}
              onClick={() => onPick({ color, pattern })}
            >
              <span className={`paper paper-${color} paper-${pattern}`} />
              {PAPER_PATTERNS[pattern]}
            </button>
          )),
        )}
      </div>
    </Popover>
  )
}
