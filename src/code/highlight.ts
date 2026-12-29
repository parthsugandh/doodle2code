export type Bit = { text: string; is: 'plain' | 'note' | 'tag' | 'name' | 'value' }

const HTML = /(?<note><!--[\s\S]*?-->)|(?<tag><\/?[\w!-]+|\/?>)|(?<name>\s[\w:-]+(?==|>|\s))|(?<value>"[^"]*")/g
const CSS = /(?<note>\/\*[\s\S]*?\*\/)|(?<tag>^[^\s{}][^{}\n]*(?=\{)|^ +[.#:*@a-z][^{};\n]*(?=\{))|(?<name>--?[\w-]+(?=:)|(?<=^ +|; )[a-z-]+(?=:))|(?<value>#[\da-f]{3,8}\b|-?\b\d*\.?\d+(?:px|s|ms|em|%|deg|cqw)?\b|'[^']*')/gm
const JS = /(?<note>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<tag>\b(?:const|let|for|of|if|function|return|new)\b)|(?<value>'[^']*'|`[^`]*`|\b\d+(?:\.\d+)?\b)/g

/** Cuts code into pieces that each get a color. Put together again, they are exactly the same code. */
export function highlight(code: string, file: string): Bit[] {
  const words = file.endsWith('.html') ? HTML : file.endsWith('.css') ? CSS : file.endsWith('.js') ? JS : null
  if (!words) return [{ text: code, is: 'plain' }]
  const bits: Bit[] = []
  let at = 0
  for (const match of code.matchAll(words)) {
    if (match[0] === '') continue
    if (match.index > at) bits.push({ text: code.slice(at, match.index), is: 'plain' })
    const [is] = Object.entries(match.groups!).find(([, text]) => text !== undefined)!
    bits.push({ text: match[0], is: is as Bit['is'] })
    at = match.index + match[0].length
  }
  if (at < code.length) bits.push({ text: code.slice(at), is: 'plain' })
  return bits
}
