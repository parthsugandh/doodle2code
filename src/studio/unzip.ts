type Entry = { name: string; size: number; read: () => Promise<ArrayBuffer> }

const END = 0x06054b50
const ENTRY = 0x02014b50
const END_SIZE = 22
const LONGEST_NOTE = 65535 // a zip can end with a note

/** What is in a zip. Nothing is unpacked until you read it. */
export function unzip(zip: ArrayBuffer): Entry[] {
  const view = new DataView(zip)
  let end = zip.byteLength - END_SIZE
  const first = Math.max(0, end - LONGEST_NOTE)
  while (end >= first && view.getUint32(end, true) !== END) end -= 1
  if (end < first) throw new Error('Not a zip')

  const entries: Entry[] = []
  let at = view.getUint32(end + 16, true)
  for (let left = view.getUint16(end + 10, true); left > 0; left -= 1) {
    if (view.getUint32(at, true) !== ENTRY) throw new Error('Damaged zip')
    const packed = view.getUint16(at + 10, true) !== 0
    const length = view.getUint32(at + 20, true)
    const nameLength = view.getUint16(at + 28, true)
    const header = view.getUint32(at + 42, true)
    entries.push({
      name: new TextDecoder().decode(new Uint8Array(zip, at + 46, nameLength)),
      size: view.getUint32(at + 24, true),
      read: async () => {
        const start = header + 30 + view.getUint16(header + 26, true) + view.getUint16(header + 28, true)
        const bytes = zip.slice(start, start + length)
        if (!packed) return bytes
        return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()
      },
    })
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }
  return entries
}
