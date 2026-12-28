/** A number from 0 to 1 that looks random but is always the same for the same `n`. */
export function chance(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export const pickBy = <T,>(list: readonly T[], n: number): T => list[Math.floor(chance(n) * list.length)]
