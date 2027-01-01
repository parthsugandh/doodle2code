/** For each question the color of its number. Without colors, they have no numbers. */
export type Folds = { chips?: string[] }

/** Questions with their answers: an empty line comes before each next question. */
export const partsOf = (text: string) =>
  text
    .split(/\n[ \t]*\n/)
    .filter((part) => part.trim())
    .map((part) => {
      const [question, ...answer] = part.replace(/^\n+/, '').split('\n')
      return { question, answer: answer.join('\n') }
    })

export const chipOf = ({ chips }: Folds, i: number) => chips?.[i % chips.length]

const ROW = 3.1 // em; the same as in folds.css
const BELOW = 1.1

/** How tall the list is with one answer open. */
export const foldedHeight = (text: string, size: number, answerHeight: (answer: string) => number) => {
  const parts = partsOf(text)
  return Math.ceil(parts.length * ROW * size + Math.max(0, ...parts.map(({ answer }) => (answer ? answerHeight(answer) : 0))) + BELOW * size)
}
