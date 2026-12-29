export type Entry = { name: string; bytes: Uint8Array<ArrayBuffer> }

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let value = n
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1
  return value
})

/** A number that changes when a file is damaged. */
function checksum(bytes: Uint8Array) {
  let sum = 0xffffffff
  for (const byte of bytes) sum = (sum >>> 8) ^ TABLE[(sum ^ byte) & 0xff]
  return (sum ^ 0xffffffff) >>> 0
}

/** Puts files in a zip as they are. Photos and fonts are already packed, so squeezing them gains little. */
export function zip(entries: Entry[]): Blob {
  const files: BlobPart[] = []
  const index: BlobPart[] = []
  let at = 0
  let indexSize = 0
  for (const { name, bytes } of entries) {
    const title = new TextEncoder().encode(name)
    const common = [
      [2, 20], // the version of zip it needs
      [2, 0x0800], // names are in UTF-8
      [2, 0], // not squeezed
      [2, 0], // no time
      [2, 0x21], // and the first date a zip knows
      [4, checksum(bytes)],
      [4, bytes.length],
      [4, bytes.length],
      [2, title.length],
      [2, 0],
    ]
    const header = numbers([[4, 0x04034b50], ...common])
    const row = numbers([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]])
    files.push(header, title, bytes)
    index.push(row, title)
    at += header.length + title.length + bytes.length
    indexSize += row.length + title.length
  }
  const count = entries.length
  const end = numbers([[4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, indexSize], [4, at], [2, 0]])
  return new Blob([...files, ...index, end], { type: 'application/zip' })
}

/** Each number with its size in bytes, the smallest part first. */
function numbers(all: number[][]) {
  const bytes = new Uint8Array(all.reduce((sum, [size]) => sum + size, 0))
  const view = new DataView(bytes.buffer)
  let at = 0
  for (const [size, value] of all) {
    if (size === 2) view.setUint16(at, value, true)
    else view.setUint32(at, value, true)
    at += size
  }
  return bytes
}
