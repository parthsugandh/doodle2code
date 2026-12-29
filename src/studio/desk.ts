/** How many slides lie next to each other: the smaller you see them, the more. Never so many that it gets full. */
export const howMany = (zoom: number) => (zoom >= 1 ? 1 : zoom >= 0.75 ? 2 : 4)

/**
 * Which slide on the desk is the first. The same ones stay as long as the open one is among them,
 * so that nothing moves when you go from one to the other.
 */
export function firstOnDesk(first: number, open: number, many: number, all: number): number {
  const kept = Math.min(Math.max(first, open - many + 1), open)
  return Math.max(0, Math.min(kept, all - many))
}
