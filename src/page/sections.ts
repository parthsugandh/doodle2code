/** The parts of the page that a button can go to. */
export const PAGE_SECTIONS = {
  pieces: 'From the last firing',
  work: 'How we work',
  visit: 'Visit the shed',
}
export type PageSection = keyof typeof PAGE_SECTIONS
