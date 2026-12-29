import { describe, expect, it } from 'vitest'
import { contrast } from '../draw/color'
import { paletteOf, PALETTES } from './designs'
import { makePalette, nameOf, readOwn, threeOf, type Own } from './ownColors'

const HARD = ['#ffffff', '#000000', '#808080', '#777777', '#ffe600', '#0f2ef1', '#ff8a5c', '#5b2ee5', '#00ff00', '#3a0d1f', '#fff6ea']

describe('your own colors', () => {
  it('are written down as one, two or three colors, and read again', () => {
    const all: Own[] = [{ main: '#5b2ee5' }, { main: '#5b2ee5', paper: '#fff6ea' }, { main: '#5b2ee5', second: '#ff8a5c', paper: '#fff6ea' }]
    expect(all.map(nameOf)).toEqual(['#5b2ee5', '#5b2ee5 #fff6ea', '#5b2ee5 #ff8a5c #fff6ea'])
    expect(all.map(nameOf).map(readOwn)).toEqual(all)
  })

  it('are left alone when they make no sense', () => {
    for (const name of ['', 'blue', '#12', '#5b2ee5 red', '#111111 #222222 #333333 #444444']) expect(readOwn(name)).toBeNull()
    expect(paletteOf({ palette: '#nonsense' })).toBe(PALETTES.blue)
  })

  it('begin with those of a ready-made palette', () => {
    const { main, paper, bits } = PALETTES.mint
    expect(threeOf('mint', PALETTES.mint)).toEqual({ colors: { main, second: bits[1], paper }, count: 3 })
    expect(threeOf('#5b2ee5 #fff6ea', paletteOf({ palette: '#5b2ee5 #fff6ea' })).count).toBe(2)
    expect(threeOf('#5b2ee5', paletteOf({ palette: '#5b2ee5' }))).toMatchObject({ colors: { main: '#5b2ee5', paper: '#ffffff' }, count: 1 })
  })

  it('stay exactly what you chose', () => {
    const { main, paper, bits } = makePalette({ main: '#5b2ee5', second: '#ff8a5c', paper: '#fff6ea' })
    expect([main, paper, bits[1]]).toEqual(['#5b2ee5', '#fff6ea', '#ff8a5c'])
  })

  it('always give words you can read, whatever you choose', () => {
    for (const main of HARD)
      for (const paper of HARD)
        for (const second of [undefined, ...HARD]) {
          const colors = makePalette({ main, second, paper })
          const { ink, quiet, card, mainWords = colors.main } = colors
          const what = nameOf({ main, second, paper })
          for (const under of [paper, card]) {
            expect(contrast(ink, under), `heading, ${what}`).toBeGreaterThanOrEqual(4.45)
            expect(contrast(quiet, under), `text, ${what}`).toBeGreaterThanOrEqual(4.45)
          }
          expect(contrast(mainWords, paper), `number, ${what}`).toBeGreaterThanOrEqual(2.95)
          expect(new Set([paper, ink, quiet, colors.main, card]).size, what).toBe(5)
        }
  })
})
