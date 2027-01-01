import { describe, expect, it, vi } from 'vitest'
import { highlight } from './highlight'
import { inRange, kindOfFont, offBy, plainName, sayFamily } from './letters'
import { namer, num, roundAll, slug } from './names'
import { escapeText, escapeValue, media, rule } from './print'
import { scriptOf } from './script'
import { BLOCKS } from './styles'

vi.mock('../studio/ownFonts', () => ({ keptFonts: () => Promise.resolve([]), widthOfOwn: () => 1 }))

describe('names', () => {
  it('are safe as a file, a class and a web address', () => {
    expect(slug('Über uns & Café!')).toBe('uber-uns-cafe')
    expect(slug('We’re here, every single day')).toBe('were-here-every-single')
    expect(slug('../../etc/passwd')).toBe('etc-passwd')
    expect(slug('नमस्ते')).toBe('')
  })

  it('are never the same twice', () => {
    const name = namer(['index'])
    expect([name('photo'), name('photo'), name('photo'), name('index')]).toEqual(['photo', 'photo-2', 'photo-3', 'index-2'])
  })
})

describe('numbers', () => {
  it('are short', () => {
    expect(num(12.3456)).toBe('12.35')
    expect(num(-0.001)).toBe('0')
    expect(roundAll('M0.00,35.123456 L-1.5 2e3')).toBe('M0,35.12 L-1.5 2e3')
  })
})

describe('writing', () => {
  it('keeps your words from becoming code', () => {
    expect(escapeText('<script>alert(1)</script> & more')).toBe('&lt;script&gt;alert(1)&lt;/script&gt; &amp; more')
    expect(escapeValue('" onclick="x')).toBe('&quot; onclick=&quot;x')
  })

  it('leaves out rules with nothing in them', () => {
    expect(rule('.a', [])).toBe('')
    expect(media('print', ['', ''])).toBe('')
    expect(media('print', [rule('.a', ['color: red'])])).toBe('@media print {\n  .a {\n    color: red;\n  }\n}\n')
  })

  it('only brings the script that is needed', () => {
    expect(scriptOf(new Set())).toBe('')
    expect(scriptOf(new Set(['tilt'] as const))).not.toContain('ripple')
  })
})

describe('what arrives while you scroll', () => {
  const code = scriptOf(new Set(['arrive', 'replay', 'tilt', 'ripple'] as const))
  it('is the same code as in the app, and works without modules', () => {
    expect(code).not.toMatch(/^(export|import) /m)
    expect(code).toContain('watchArrivals()')
    expect(() => new Function(code)).not.toThrow()
  })
  it('never hides anything without scripts, on paper, or for people who want less motion', () => {
    const hides = BLOCKS.arrive.slice(0, BLOCKS.arrive.indexOf('.bit'))
    expect(hides).toMatch(/@media screen and \(scripting: enabled\) and \(prefers-reduced-motion: no-preference\) \{[^@]*opacity: 0;/)
  })
})

describe('fonts', () => {
  it('knows which letters are in a file', () => {
    expect(inRange('U+0-FF, U+131', 'Hello')).toBe(true)
    expect(inRange('U+20, U+900-97F', 'Hello world')).toBe(false) // a space does not count
    expect(inRange('U+20, U+900-97F', 'नमस्ते')).toBe(true)
    expect(inRange('U+4??', 'я')).toBe(true)
  })

  it('finds the closest weight', () => {
    expect(offBy('100 900', 650)).toBe(0)
    expect(offBy('400', 700)).toBe(300)
  })

  it('says a family without how its file works', () => {
    expect(plainName('Hanken Grotesk Variable')).toBe('Hanken Grotesk')
    expect(sayFamily("'Hanken Grotesk Variable', system-ui, sans-serif", new Map())).toBe("'Hanken Grotesk', system-ui, sans-serif")
    expect(sayFamily("'own-1'", new Map([['own-1', "Bob's Font"]]))).toBe("'Bobs Font'")
  })

  it('sees what kind of file it is', () => {
    expect(kindOfFont(new TextEncoder().encode('wOF2....').buffer)).toBe('woff2')
    expect(kindOfFont(new Uint8Array([0, 1, 0, 0]).buffer)).toBe('ttf')
  })
})

describe('colors for reading', () => {
  const samples: [string, string][] = [
    ['index.html', '<!-- Hi -->\n<a class="x" href="a.html">Go & "see"</a>\n'],
    ['styles.css', "/* Hi */\n@media (width < 600px) {\n  .a:hover {\n    --x: 1.5; color: #fff;\n    font: 600 1px 'A B';\n  }\n}\n"],
    ['script.js', "// Hi\nconst a = 'x' + `b${1}`\nfor (const b of c) b()\n"],
  ]
  it.each(samples)('never changes %s', (name, code) => {
    const bits = highlight(code, name)
    expect(bits.map((bit) => bit.text).join('')).toBe(code)
    expect(new Set(bits.map((bit) => bit.is)).size).toBeGreaterThan(2)
  })
})
