import { useEffect, useRef, useState } from 'react'
import { ColorPicker } from '../draw/ColorPicker'
import { Popover, Segments } from '../draw/Popover'
import type { Edge, Spot } from './dock'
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
import { AddIcon, AlignCenterIcon, AlignLeftIcon, AlignRightIcon } from './icons'
import { addFonts, FONT_FILES, removeFont, useOwnFonts } from './ownFonts'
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
  const [picking, setPicking] = useState<DOMRect | null>(null) // the button that opened all colors
  // With room to spare, stay out of the way: up in the corner that the words are not in.
  const side = anchor.left + anchor.width / 2 > innerWidth / 2 + 1 ? 'left' : 'right'
  const corner = innerWidth >= ROOMY ? { [side]: spot === side || strip === side ? 108 : 16 } : undefined
  return (
    <>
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
                onChange={(font) => onStyle({ font, size: undefined })}
              />
              <SizePicker size={Math.round(sizeOfWords(text) * scale)} onPick={(size) => onStyle({ size })} />
            </div>
            <Letters words={text} onStyle={onStyle} />
            <FontPicker words={text} onPick={(face) => onStyle({ face })} />
            <div className="word-colors" role="group" aria-label="Color of the words">
              {[...new Set([text.color, '#14161c', '#ffffff', ...(palette?.colors ?? [])])].slice(0, 7).map((color) => (
                <button
                  key={color}
                  type="button"
                  className="swatch"
                  aria-label={`Color ${color}`}
                  aria-pressed={color === text.color}
                  style={{ color }}
                  onClick={() => onColor(color)}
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
      {picking && text && onColor && palette && onPresets && (
        <ColorPicker
          title="Color of the words"
          anchor={picking}
          color={text.color}
          presets={palette.presets}
          recent={palette.recent}
          onPick={onColor}
          onPresets={onPresets}
          onClose={() => setPicking(null)}
        />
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
function FontPicker({ words, onPick }: { words: Text; onPick: (font: FontName | undefined) => void }) {
  const row = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const own = useOwnFonts()
  const [problem, setProblem] = useState('')
  const chosen = faceOfWords(words)
  const chosenOwn = ownName(chosen)

  // Starts at the font these words have now.
  useEffect(() => {
    const element = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (element) row.current!.scrollLeft = element.offsetLeft - row.current!.clientWidth / 2 + element.offsetWidth / 2
  }, [chosenOwn])

  async function add(files: File[]) {
    if (files.length === 0) return
    setProblem('')
    const { added, saved } = await addFonts(files)
    if (added.length === 0) return setProblem('No font found in there. Choose a .ttf, .otf, .woff or .zip file.')
    if (!saved) setProblem('This device has no room to save that font. It will be gone when you leave.')
    onPick(`own:${added[0]}`)
  }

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
        <button type="button" className="add-font" onClick={() => input.current?.click()}>
          <AddIcon />
          <small>Your font</small>
        </button>
        {own.map((name) => tile(`own:${name}`, name))}
        {Object.entries(FONTS).map(([face, { name }]) => tile(face as FontName, name))}
      </div>
      <input
        ref={input}
        type="file"
        accept={FONT_FILES}
        multiple
        hidden
        onChange={(event) => {
          add([...(event.target.files ?? [])])
          event.target.value = '' // so that the same file can be chosen again
        }}
      />
      {problem && (
        <p className="font-problem" role="alert">
          {problem}
        </p>
      )}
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
