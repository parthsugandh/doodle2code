/** A name that is safe for a file on any computer. */
export const plain = (name: string) => name.replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ').trim() || 'My website'

/** Hands someone a file, the way a download link would. */
export function saveFile(file: Blob, name: string) {
  const address = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = address
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(address), 60_000)
}
