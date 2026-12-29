import { expect, it } from 'vitest'
import { unzip } from './unzip'
import { zip } from './zip'

const text = (words: string) => new TextEncoder().encode(words)
const files = [
  { name: 'read me.txt', bytes: text('hello') },
  { name: 'websites/1 Café.json', bytes: text('{"a":1}') },
  { name: 'pictures/empty', bytes: new Uint8Array(0) },
]

it('gives back what went in', async () => {
  const entries = unzip(await zip(files).arrayBuffer())
  expect(entries.map(({ name }) => name)).toEqual(files.map(({ name }) => name))
  for (const [i, entry] of entries.entries()) expect(new Uint8Array(await entry.read())).toEqual(files[i].bytes)
})

it('writes the checksum other programs look at', async () => {
  const view = new DataView(await zip(files).arrayBuffer())
  expect(view.getUint32(14, true)).toBe(0x3610a686) // of "hello"
})
