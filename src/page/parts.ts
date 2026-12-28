/** The slides of the sample website, and what they are called. */
export const PAGE_PARTS = {
  top: 'Home',
  pieces: 'What we do',
  work: 'About us',
  visit: 'Contact',
}
export type PagePart = keyof typeof PAGE_PARTS

/** What they were called while the sample was a pottery shop. Websites from then still say so. */
export const OLD_NAMES: Partial<Record<string, string>> = {
  pieces: 'From the last firing',
  work: 'How we work',
  visit: 'Visit the shed',
}
