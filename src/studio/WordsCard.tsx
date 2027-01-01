import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ColorPicker } from '../draw/ColorPicker'
import { Popover, Segments } from '../draw/Popover'
import type { Edge, Spot } from './dock'
import { startAtChosen } from './measure'
import type { Settings } from './settings'
import {
  BIGGEST_WORDS,
  faceOfWords,
  FONTS,
  fontStyle,
  isBold,
  nextSize,
  ownName,
  sizeOfWords,
  SMALLEST_WORDS,
  type FontName,
  type WordStyle,
} from './fonts'
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon } from './icons'
import { removeFont, useOwnFonts } from './ownFonts'
import { useAddFont } from './useAddFont'
import type { Content } from './things'

type Text = Extract<Content, { type: 'text' }>

type Props = {
  title: string
  anchor: DOMRect // the words themselves
  spot: Spot // where the tools are
  strip: Edge // where your slides lie
  words: string
  onWords: (words: string) => void
  /** Only for words you added yourself; the sample's words keep their own style. */
  text?: Text
  scale?: number // how far they were stretched
  onStyle?: (part: Partial<WordStyle>) => void
  onColor?: (color: string) => void
  /** The colors you use, and what changes them. */
  palette?: Pick<Settings, 'colors' | 'presets' | 'recent'>
  onPresets?: (presets: string[]) => void
  onLink?: () => void
  onOriginal?: () => void
  onDelete?: () => void
  onClose: () => void
}

const ROOMY = 1000 // px
const KINDS_OF_WORDS = { heading: 'Heading', body: 'Text' }

/** Type, and the words on the slide change as you go. */
export function WordsCard(props: Props) {
  const { title, anchor, spot, strip, words, text, scale = 1, palette, onWords, onStyle, onColor, onPresets, onLink, onOriginal, onDelete, onClose } = props
  // With room to spare, stay out of the way: up in the corner that the words are not in.
  const side = anchor.left + anchor.width / 2 > innerWidth / 2 + 1 ? 'left' : 'right'
  const corner = innerWidth >= ROOMY ? { [side]: spot === side || strip === side ? 108 : 16 } : undefined
  return (
      <Popover title={title} anchor={anchor} corner={corner} width={320} onClose={onClose}>
        <label className="field">
          Words
          <textarea
            rows={text?.folds ? 7 : 3}
            maxLength={2000}
            autoFocus
            value={words}
            onFocus={(event) => event.target.select()}
            onChange={(event) => onWords(event.target.value)}
            onKeyDown={(event) => {
              if (!text || !onStyle || !(event.metaKey || event.ctrlKey)) return
              const key = event.key.toLowerCase()
              if (key === 'b') onStyle({ bold: !isBold(text) })
              else if (key === 'i') onStyle({ italic: !text.italic })
              else if (key === 'u') onStyle({ underline: !text.underline })
              else return
              event.preventDefault()
            }}
          />
        </label>
        {text && onStyle && onColor && (
          <>
            <div className="kind-and-size">
              <Segments
                label="Kind of words"
                options={KINDS_OF_WORDS}
                value={text.font}
                // Each kind has a size of its own.
                onChange={(font) => onStyle({ font, size: undefined, folds: undefined })}
              />
              <SizePicker size={Math.round(sizeOfWords(text) * scale)} onPick={(size) => onStyle({ size })} />
            </div>
            <Letters words={text} onStyle={onStyle} />
            <FontPicker words={text} onPick={(face) => onStyle({ face })} />
            <WordColors color={text.color} palette={palette} onPick={onColor} onPresets={onPresets} />
          </>
        )}
        {text?.font === 'body' && onStyle && (
          <>
            <button
              type="button"
              className="menu-row"
              role="switch"
              aria-checked={Boolean(text.folds)}
              onClick={() => onStyle({ folds: text.folds ? undefined : {} })}
            >
              Questions that open
              <span className="switch" />
            </button>
            {text.folds && <p className="note">First the question, then its answer below it, and an empty line before the next one.</p>}
          </>
        )}
        {onLink && (
          <button type="button" className="menu-row" onClick={onLink}>
            Link to…
          </button>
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

type ColorsProps = {
  color: string
  palette?: Pick<Settings, 'colors' | 'presets' | 'recent'>
  onPick: (color: string) => void
  onPresets?: (presets: string[]) => void
}

/** A few colors, and behind the flower all the others. */
export function WordColors({ color: chosen, palette, onPick, onPresets }: ColorsProps) {
  const [picking, setPicking] = useState<DOMRect | null>(null) // the button that opened all colors
  return (
    <>
      <div className="word-colors" role="group" aria-label="Color of the words">
        {[...new Set([chosen, '#14161c', '#ffffff', ...(palette?.colors ?? [])])].slice(0, 7).map((color) => (
          <button
            key={color}
            type="button"
            className="swatch"
            aria-label={`Color ${color}`}
            aria-pressed={color === chosen}
            style={{ color }}
            onClick={() => onPick(color)}
          />
        ))}
        <button
          type="button"
          className="swatch"
          aria-label="More colors"
          aria-expanded={picking !== null}
          onClick={(event) => {
            if (picking) return setPicking(null)
            // Points at the flower itself, which is smaller than the button around it.
            const { left, top, width, height } = event.currentTarget.getBoundingClientRect()
            setPicking(new DOMRect(left, top + 9, width, height - 18))
          }}
        >
          <span className="rainbow" />
        </button>
      </div>
      {picking && palette && onPresets && createPortal(
        <ColorPicker
          title="Color of the words"
          anchor={picking}
          color={chosen}
          presets={palette.presets}
          recent={palette.recent}
          onPick={onPick}
          onPresets={onPresets}
          onClose={() => setPicking(null)}
        />,
        document.querySelector('.studio')!,
      )}
    </>
  )
}

const ALIGN = {
  left: { label: 'Align left', Icon: AlignLeftIcon },
  center: { label: 'Align to the middle', Icon: AlignCenterIcon },
  right: { label: 'Align right', Icon: AlignRightIcon },
}

/** Bold, italic and so on, for all the words together. */
function Letters({ words, onStyle }: { words: Text; onStyle: (part: Partial<WordStyle>) => void }) {
  const bold = isBold(words)
  // The frame fits around the words, so a single line has nowhere to go.
  const oneLine = words.height < sizeOfWords(words) * 2
  const toggle = (label: string, letter: string, on: boolean, part: Partial<WordStyle>) => (
    <button type="button" className={label.toLowerCase()} aria-label={label} aria-pressed={on} onClick={() => onStyle(part)}>
      {letter}
    </button>
  )
  return (
    <div className="letters">
      <div role="group" aria-label="Letters">
        {toggle('Bold', 'B', bold, { bold: !bold })}
        {toggle('Italic', 'I', !!words.italic, { italic: !words.italic })}
        {toggle('Underline', 'U', !!words.underline, { underline: !words.underline })}
        {toggle('Strikethrough', 'S', !!words.strike, { strike: !words.strike })}
      </div>
      <div role="group" aria-label="Lines">
        {(Object.keys(ALIGN) as (keyof typeof ALIGN)[]).map((align) => {
          const { label, Icon } = ALIGN[align]
          return (
            <button
              key={align}
              type="button"
              aria-label={label}
              aria-pressed={align === (words.align ?? 'left')}
              disabled={oneLine}
              onClick={() => onStyle({ align })}
            >
              <Icon />
            </button>
          )
        })}
      </div>
    </div>
  )
}

function SizePicker({ size, onPick }: { size: number; onPick: (size: number) => void }) {
  // While you type, it is often not a size yet, so keep it apart until you are done.
  const [draft, setDraft] = useState<string | null>(null)
  function done() {
    const typed = Math.round(Number(draft))
    if (draft !== null && typed > 0) onPick(Math.max(SMALLEST_WORDS, Math.min(typed, BIGGEST_WORDS)))
    setDraft(null)
  }
  return (
    <div className="size-picker" role="group" aria-label="Size">
      <button type="button" aria-label="Smaller" disabled={size <= SMALLEST_WORDS} onClick={() => onPick(nextSize(size, false))}>
        −
      </button>
      <input
        aria-label="Size of the words"
        inputMode="numeric"
        value={draft ?? size}
        maxLength={3}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft(event.target.value.replace(/\D/g, ''))}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        onBlur={done}
      />
      <button type="button" aria-label="Bigger" disabled={size >= BIGGEST_WORDS} onClick={() => onPick(nextSize(size, true))}>
        +
      </button>
    </div>
  )
}

/** A row to swipe through, with your own fonts first. Every font shows its own letters. */
export function FontPicker({ words, onPick }: { words: WordStyle; onPick: (font: FontName | undefined) => void }) {
  const row = useRef<HTMLDivElement>(null)
  const own = useOwnFonts()
  const add = useAddFont((name) => onPick(`own:${name}`))
  const chosen = faceOfWords(words)
  const chosenOwn = ownName(chosen)

  // Starts at the font these words have now.
  useEffect(() => startAtChosen(row.current), [chosenOwn])

  const tile = (face: FontName, name: string) => (
    <button key={face} type="button" aria-pressed={face === chosen} onClick={() => onPick(face)}>
      <span aria-hidden="true" style={{ ...fontStyle({ font: words.font, face }), lineHeight: undefined }}>
        Aa
      </span>
      <small>{name}</small>
    </button>
  )
  return (
    <>
      <div ref={row} className="fonts" role="group" aria-label="Font">
        {add.tile}
        {own.map((name) => tile(`own:${name}`, name))}
        {Object.entries(FONTS).map(([face, { name }]) => tile(face as FontName, name))}
      </div>
      {add.problem}
      {chosenOwn !== undefined && own.includes(chosenOwn) && (
        <button
          type="button"
          className="forget-font"
          onClick={() => {
            onPick(undefined)
            removeFont(chosenOwn)
          }}
        >
          Take {chosenOwn} out of your fonts
        </button>
      )}
    </>
  )
}
