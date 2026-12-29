import { useRef, useState } from 'react'
import { AddIcon } from './icons'
import { addFonts, FONT_FILES } from './ownFonts'

/** The first tile in a row of fonts, to add your own. What went wrong goes under the row. */
export function useAddFont(onAdded: (name: string) => void) {
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState('')

  async function add(files: File[]) {
    if (files.length === 0) return
    setProblem('')
    const { added, saved } = await addFonts(files)
    if (added.length === 0) return setProblem('No font found in there. Choose a .ttf, .otf, .woff or .zip file.')
    if (!saved) setProblem('This device has no room to save that font. It will be gone when you leave.')
    onAdded(added[0])
  }

  return {
    tile: (
      <>
        <button type="button" className="add-font" onClick={() => input.current?.click()}>
          <AddIcon />
          <small>Your font</small>
        </button>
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
      </>
    ),
    problem: problem && (
      <p className="font-problem" role="alert">
        {problem}
      </p>
    ),
  }
}
