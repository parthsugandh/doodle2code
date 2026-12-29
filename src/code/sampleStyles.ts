import css from '../page/SlideGround.css?raw'
import { media, rule } from './print'
import { num } from './names'
import { sayFamily } from './letters'

const EDITOR_ONLY = /data-empty|backdrop|slide-art/
const NARROW = /\.on-phone/

/** The styles of the sample website, from the same file the app uses. Sizes grow along with the page. */
export function sampleStyles(): { wide: string; phone: string[] } {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(css)
  const wide: string[] = []
  const phone: string[] = []
  const print = (rules: CSSRuleList, into: (selector: string) => string[] | null, wrap: (text: string) => string) => {
    for (const item of rules) {
      if (item instanceof CSSMediaRule) print(item.cssRules, into, (text) => media(item.conditionText, [text]))
      if (!(item instanceof CSSStyleRule)) continue
      const selectors = item.selectorText.split(/,\s*(?![^(]*\))/).filter((one) => !EDITOR_ONLY.test(one))
      if (selectors.length === 0) continue
      const lines = linesOf(item.style)
      const list = into(item.selectorText)
      if (list && lines.length > 0) list.push(wrap(rule(selectors.map(renamed).join(',\n'), lines)))
    }
  }
  print(sheet.cssRules, (selector) => (NARROW.test(selector) ? phone : wide), (text) => text)
  // On a computer, what you added lies on the slide itself.
  const added = rule('.added', ['display: contents'])
  const low = rule('.ground .low', ['object-position: 50% 100%'])
  return { wide: [...wide, low, added].join('\n'), phone: [...phone, rule('.stacks .added', ['display: block', 'height: calc(var(--height) * var(--px))'])] }
}

const renamed = (selector: string) =>
  selector
    .replace(/\.on-phone/g, '.stacks')
    .replace(/\bsvg\b/g, '.sketch') // these became files of their own
    .replace(/\[data-kind=.words.\]/g, ':is(h1, h2, h3, p)')

function linesOf(style: CSSStyleDeclaration): string[] {
  return style.cssText
    .split(/;\s*(?![^(]*\))/)
    .filter((line) => line && !line.startsWith('pointer-events') && !line.startsWith('-webkit-tap'))
    .map((line) =>
      line
        .replace(/var\(--height\)/g, 'calc(var(--height) * var(--px))')
        .replace(/(-?[\d.]+)px/g, (_, n: string) => (Number(n) === 0 ? '0' : `calc(${num(Number(n))} * var(--px))`))
        .replace(/(?<=font(?:-family)?: .*)"([^"]+)"/g, (_, name: string) => sayFamily(name, new Map())),
    )
}
