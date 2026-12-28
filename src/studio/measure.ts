import { fontStyle, widestWords, type WordStyle } from './fonts'

/** How much room words take, measured with the real letters. */
export function sizeOfText({ text, ...look }: WordStyle & { text: string }) {
  const ruler = document.createElement('span')
  ruler.className = `text text-${look.font} text-ruler`
  Object.assign(ruler.style, fontStyle(look), { maxWidth: `${widestWords(look)}px` })
  // A last empty line only counts when something is on it.
  ruler.textContent = text.endsWith('\n') || text === '' ? `${text}\u200b` : text
  document.querySelector('.studio')!.append(ruler)
  const { width, height } = ruler.getBoundingClientRect()
  ruler.remove()
  return { width: Math.max(24, Math.ceil(width) + 1), height: Math.ceil(height) }
}
