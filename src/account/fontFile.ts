import type { Kept } from '../studio/ownFonts'

/** File names in your account can only have plain letters, and names of fonts can have any. */
export const fileOf = (key: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(key)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
export const keyOfFile = (file: string) =>
  new TextDecoder().decode(
    Uint8Array.from(atob(file.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0)),
  )

/** The font in a file from an account, which only has its bytes. */
export async function fontFrom(file: string, bytes: Blob): Promise<Kept> {
  const [family, weight, slant] = keyOfFile(file).split('|')
  return { family, weight, italic: slant === 'italic', bytes: await bytes.arrayBuffer() }
}
