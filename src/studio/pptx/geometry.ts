/**
 * The outlines of shapes in a PowerPoint. A shape is a list of small sums and a path that uses their
 * outcomes, so that a corner stays as round when you make the shape wider.
 */
export type Shape = {
  av: string // what you can pull at in PowerPoint, as "name sum;name sum"
  gd: string // and what follows from it
  paths: { d: string; w?: number; h?: number; fill?: string; stroke?: boolean }[]
  room?: string[] // where its words go: left, top, right and bottom
}

export type Outline = {
  d: string // as in SVG
  fill: string // "none", or how much lighter or darker than the color
  stroke: boolean
  ends: [End, End] | null // for the heads of arrows
}
type End = { x: number; y: number; angle: number }

const TURN = 21_600_000 // a whole turn, in the unit of PowerPoint
const rad = (angle: number) => (angle / TURN) * 2 * Math.PI
const back = (angle: number) => (angle / (2 * Math.PI)) * TURN

const SUMS: Record<string, (x: number, y: number, z: number) => number> = {
  '*/': (x, y, z) => (z === 0 ? 0 : (x * y) / z),
  '+-': (x, y, z) => x + y - z,
  '+/': (x, y, z) => (z === 0 ? 0 : (x + y) / z),
  '?:': (x, y, z) => (x > 0 ? y : z),
  abs: (x) => Math.abs(x),
  at2: (x, y) => back(Math.atan2(y, x)),
  cat2: (x, y, z) => x * Math.cos(Math.atan2(z, y)),
  cos: (x, y) => x * Math.cos(rad(y)),
  max: (x, y) => Math.max(x, y),
  min: (x, y) => Math.min(x, y),
  mod: (x, y, z) => Math.hypot(x, y, z),
  pin: (x, y, z) => (y < x ? x : y > z ? z : y),
  sat2: (x, y, z) => x * Math.sin(Math.atan2(z, y)),
  sin: (x, y) => x * Math.sin(rad(y)),
  sqrt: (x) => Math.sqrt(Math.max(0, x)),
  tan: (x, y) => x * Math.tan(rad(y)),
  val: (x) => x,
}

/** The names every shape can use. */
function known(w: number, h: number): Map<string, number> {
  const [small, large] = [Math.min(w, h), Math.max(w, h)]
  const names = new Map(
    Object.entries({ w, h, l: 0, t: 0, r: w, b: h, hc: w / 2, vc: h / 2, ss: small, ls: large }),
  )
  for (const part of [2, 3, 4, 5, 6, 8, 10, 12, 16, 32]) {
    names.set(`wd${part}`, w / part)
    names.set(`hd${part}`, h / part)
    names.set(`ssd${part}`, small / part)
  }
  for (const part of [2, 4, 8]) {
    names.set(`cd${part}`, TURN / part)
    for (const times of [3, 5, 7]) names.set(`${times}cd${part}`, (times * TURN) / part)
  }
  return names
}

/** Works a shape out at this size. `pulled` is what someone changed about it. */
export function measure(shape: Shape, w: number, h: number, pulled: string = '') {
  const names = known(w, h)
  const value = (word = '0') => names.get(word) ?? (Number(word) || 0)
  for (const line of `${shape.av};${pulled};${shape.gd}`.split(';')) {
    const [name, sum, x, y, z] = line.split(' ')
    if (name) names.set(name, SUMS[sum]?.(value(x), value(y), value(z)) ?? 0)
  }
  return value
}

/** The paths of a shape of this size. They come out `unit` times as big. */
export function outlines(shape: Shape, w: number, h: number, pulled: string, unit: number): Outline[] {
  const value = measure(shape, w, h, pulled)
  return shape.paths.map((path) => {
    const wide = (path.w ? w / path.w : 1) * unit
    const tall = (path.h ? h / path.h : 1) * unit
    return { ...trace(path.d, value, wide, tall), fill: path.fill ?? 'norm', stroke: path.stroke ?? true }
  })
}

function trace(steps: string, value: (word?: string) => number, wide: number, tall: number) {
  const found: [number, number][] = [] // every point, to know which way it goes at the ends
  const round = (n: number) => Math.round(n * 1000) / 1000
  let [d, x, y] = ['', 0, 0]
  let closed = false
  for (const step of steps.split(';')) {
    const [kind, ...words] = step.split(' ')
    if (kind === 'Z') {
      d += 'Z'
      closed = true
      continue
    }
    if (kind === 'A') {
      const [rx, ry] = [value(words[0]) * wide, value(words[1]) * tall]
      const [start, sweep] = [value(words[2]), Math.max(-TURN, Math.min(TURN, value(words[3])))]
      const from = onOval(start, rx, ry)
      const [middleX, middleY] = [x - from[0], y - from[1]]
      // Half at a time, because SVG cannot do a whole turn at once.
      for (const part of [0.5, 1]) {
        const to = onOval(start + sweep * part, rx, ry)
        ;[x, y] = [middleX + to[0], middleY + to[1]]
        d += `A${round(Math.abs(rx))} ${round(Math.abs(ry))} 0 0 ${sweep > 0 ? 1 : 0} ${round(x)} ${round(y)}`
        found.push([x, y])
      }
      continue
    }
    const points = words.map((word, i) => value(word) * (i % 2 ? tall : wide))
    d += kind + points.map(round).join(' ')
    for (let i = 0; i < points.length; i += 2) found.push([points[i], points[i + 1]])
    ;[x, y] = points.slice(-2)
  }
  return { d, ends: closed || found.length < 2 ? null : endsOf(found) }
}

/** An angle in PowerPoint is the one you see, also on an oval. */
function onOval(angle: number, rx: number, ry: number): [number, number] {
  const seen = rad(angle)
  const real = Math.atan2(Math.abs(rx) * Math.sin(seen), Math.abs(ry) * Math.cos(seen))
  return [rx * Math.cos(real), ry * Math.sin(real)]
}

function endsOf(points: [number, number][]): [End, End] {
  const end = ([x, y]: [number, number], others: [number, number][]): End => {
    const [fromX, fromY] = others.find((p) => Math.hypot(p[0] - x, p[1] - y) > 0.01) ?? [x - 1, y]
    return { x, y, angle: Math.atan2(y - fromY, x - fromX) }
  }
  return [end(points[0], points.slice(1)), end(points[points.length - 1], points.slice(0, -1).reverse())]
}
