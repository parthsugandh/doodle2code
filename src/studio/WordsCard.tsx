import { Popover, Segments } from '../draw/Popover'
import type { Spot } from './dock'
import type { Content } from './things'

type Text = Extract<Content, { type: 'text' }>

type Props = {
  title: string
  anchor: DOMRect // the words themselves
  spot: Spot // where the tools are
  words: string
  onWords: (words: string) => void
  /** Only for words you added yourself; the sample's words keep their own style. */
  text?: Text
  colors?: string[]
  onStyle?: (part: Partial<Pick<Text, 'font' | 'color'>>) => void
  onOriginal?: () => void
  onDelete?: () => void
  onClose: () => void
}

const ROOMY = 1000 // px
const FONTS = { heading: 'Heading', body: 'Text' }

/** Type, and the words on the slide change as you go. */
export function WordsCard(props: Props) {
  const { title, anchor, spot, words, text, colors, onWords, onStyle, onOriginal, onDelete, onClose } = props
  // With room to spare, stay out of the way: up in the corner that the words are not in.
  const side = anchor.left + anchor.width / 2 > innerWidth / 2 + 1 ? 'left' : 'right'
  const corner = innerWidth >= ROOMY ? { [side]: spot === side ? 108 : 16 } : undefined
  return (
    <Popover title={title} anchor={anchor} corner={corner} width={320} onClose={onClose}>
      <label className="field">
        Words
        <textarea
          rows={3}
          maxLength={2000}
          autoFocus
          value={words}
          onFocus={(event) => event.target.select()}
          onChange={(event) => onWords(event.target.value)}
        />
      </label>
      {text && onStyle && (
        <>
          <Segments
            label="Kind of words"
            options={FONTS}
            value={text.font}
            onChange={(font) => onStyle({ font })}
          />
          <div className="word-colors" role="group" aria-label="Color of the words">
            {[...new Set([text.color, '#14161c', '#ffffff', ...(colors ?? [])])].slice(0, 8).map((color) => (
              <button
                key={color}
                type="button"
                className="swatch"
                aria-label={`Color ${color}`}
                aria-pressed={color === text.color}
                style={{ color }}
                onClick={() => onStyle({ color })}
              />
            ))}
          </div>
        </>
      )}
      {onOriginal && (
        <button type="button" className="menu-row" onClick={onOriginal}>
          Put back the original
        </button>
      )}
      {onDelete && (
        <button type="button" className="menu-row danger-row" onClick={onDelete}>
          Remove
        </button>
      )}
    </Popover>
  )
}
