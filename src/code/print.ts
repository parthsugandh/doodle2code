const VOID = new Set(['br', 'img', 'link', 'meta'])
const SVG = 'http://www.w3.org/2000/svg'
/** These keep their text on the same line, because a new line would show as a space. */
const TIGHT = new Set(['a', 'button', 'span', 'title'])
const ALWAYS_TIGHT = new Set(['h1', 'h2', 'h3', 'p'])

export const escapeText = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;')
export const escapeValue = (text: string) => escapeText(text).replace(/&gt;/g, '>').replace(/"/g, '&quot;')

/** Writes HTML the way a person would: every element on its own line, and what is inside it a step to the right. */
export function printNode(node: Node, depth = 0): string {
  const step = '  '.repeat(depth)
  if (node.nodeType === 8) return `\n${step}<!-- ${node.textContent} -->\n`
  if (node.nodeType === 3) return node.textContent!.trim() ? `${step}${escapeText(node.textContent!.trim())}\n` : ''
  const element = node as Element
  const { open, close } = tagsOf(element)
  if (!close) return `${step}${open}\n`
  if (element.childNodes.length === 0) return `${step}${open}${close}\n`
  if (isTight(element)) return `${step}${open}${inLine(element)}${close}\n`
  return `${step}${open}\n${[...element.childNodes].map((child) => printNode(child, depth + 1)).join('').replace(/^\n/, '')}${step}${close}\n`
}

const isTight = (element: Element) =>
  element.namespaceURI !== SVG &&
  (ALWAYS_TIGHT.has(element.localName) ||
    (TIGHT.has(element.localName) && [...element.childNodes].some((child) => child.nodeType === 3)))

const inLine = (element: Element): string =>
  [...element.childNodes]
    .map((child) => {
      if (child.nodeType === 3) return escapeText(child.textContent!)
      const { open, close } = tagsOf(child as Element)
      return close ? open + inLine(child as Element) + close : open
    })
    .join('')

/** What you look for first comes first. */
const rank = (name: string) => (name === 'id' ? 0 : name === 'class' ? 1 : 2)

function tagsOf(element: Element) {
  const name = element.localName === 'lineargradient' ? 'linearGradient' : element.localName
  const values = [...element.attributes].sort((a, b) => rank(a.name) - rank(b.name)).map(({ name: key, value }) => (value === '' && key !== 'alt' ? ` ${key}` : ` ${key}="${escapeValue(value)}"`))
  const start = `<${name}${values.join('')}`
  if (element.namespaceURI === SVG && element.childNodes.length === 0) return { open: `${start} />`, close: '' }
  if (VOID.has(name)) return { open: `${start}>`, close: '' }
  return { open: `${start}>`, close: `</${name}>` }
}

/** One rule of a stylesheet. Without anything in it, there is no rule. */
export function rule(selector: string, lines: string[], depth = 0): string {
  if (lines.length === 0) return ''
  const step = '  '.repeat(depth)
  return `${step}${selector} {\n${lines.map((line) => `${step}  ${line};\n`).join('')}${step}}\n`
}

/** Rules that only count on some screens. */
export function media(query: string, rules: string[]): string {
  const inside = rules.filter(Boolean)
  return inside.length > 0 ? `@media ${query} {\n${inside.join('\n').replace(/^(?=.)/gm, '  ')}}\n` : ''
}
