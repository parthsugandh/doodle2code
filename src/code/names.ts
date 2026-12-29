/** Plain letters, digits and dashes: safe as a file name, in a web address and as a class. */
export function slug(text: string, words = 4): string {
  const plain = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f’']/g, '')
    .toLowerCase()
  return (plain.match(/[a-z0-9]+/g) ?? []).slice(0, words).join('-').slice(0, 32).replace(/-$/, '')
}

/** Gives every name once. The second "photo" becomes "photo-2". */
export function namer(taken: string[] = []) {
  const used = new Set(taken)
  return (wanted: string): string => {
    let name = wanted
    for (let n = 2; used.has(name); n += 1) name = `${wanted}-${n}`
    used.add(name)
    return name
  }
}

/** Two digits after the point is finer than any screen. */
export const num = (n: number) => String(Math.round(n * 100) / 100 || 0)

/** The same for all the numbers in a path. */
export const roundAll = (text: string) => text.replace(/-?\d*\.\d+(e-?\d+)?/g, (n) => num(Number(n)))
