import { expect, test } from 'vitest'
import { cssNameOf } from './fonts'
import { readFileName, worthKeeping } from './ownFonts'
import { unzip } from './unzip'

test('the name of a file says which font it is, and which part of it', () => {
  const read = (file: string) => {
    const { family, weight, italic } = readFileName(file)
    return [family, weight, ...(italic ? ['italic'] : [])]
  }
  expect(read('Open_Sans-BoldItalic.ttf')).toEqual(['Open Sans', '700', 'italic'])
  expect(read('static/Roboto-SemiBold.ttf')).toEqual(['Roboto', '600'])
  expect(read('Roboto-Italic-VariableFont_wdth,wght.ttf')).toEqual(['Roboto', '100 900', 'italic'])
  expect(read('Inter[opsz,wght].ttf')).toEqual(['Inter', '100 900'])
  expect(read('Great Vibes-Regular (1).otf')).toEqual(['Great Vibes', '400'])
  expect(read('Playfair Display.woff2')).toEqual(['Playfair Display', '400'])
  expect(read('Great Kobold.otf')).toEqual(['Great Kobold', '400'])
  expect(read('Magic.ttf')).toEqual(['Magic', '400'])
})

test('from a zip with many weights, only the useful ones are kept', () => {
  const cut = (weight: string) => ({ family: 'A', weight, italic: false })
  expect(worthKeeping(['100', '400', '500', '700'].map(cut))).toEqual(['400', '700'].map(cut))
  expect(worthKeeping(['400', '100 900'].map(cut))).toEqual([cut('100 900')])
  expect(worthKeeping([cut('300')])).toEqual([cut('300')])
})

test('different fonts never share a name in CSS', () => {
  expect(cssNameOf('A B')).not.toBe(cssNameOf('AB'))
  expect(cssNameOf('हिन्दी "x"; 8')).toMatch(/^own-[\w-]+$/)
})

const ZIP = 'UEsDBBQAAAAIAAFsnF0v+vhICwAAAHgAAAAFAAAAYS50eHTLSM3JyVfIoDsJAFBLAwQUAAAAAAABbJxdz2IgGQUAAAAFAAAACQAAAG1hcC9iLnR4dHBsYWluUEsBAhQDFAAAAAgAAWycXS/6+EgLAAAAeAAAAAUAAAAAAAAAAAAAAIABAAAAAGEudHh0UEsBAhQDFAAAAAAAAWycXc9iIBkFAAAABQAAAAkAAAAAAAAAAAAAAIABLgAAAG1hcC9iLnR4dFBLBQYAAAAAAgACAGoAAABaAAAABgBhIG5vdGU='

test('a zip opens, also with a note at the end', async () => {
  const files = unzip(Uint8Array.from(atob(ZIP), (c) => c.charCodeAt(0)).buffer)
  const texts = await Promise.all(files.map(async ({ name, read }) => [name, new TextDecoder().decode(await read())]))
  expect(texts).toEqual([
    ['a.txt', 'hello '.repeat(20)],
    ['map/b.txt', 'plain'],
  ])
  expect(() => unzip(new ArrayBuffer(40))).toThrow('Not a zip')
})
