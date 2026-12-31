import { fitCubic } from 'fit-curve'
import type { Point } from './geometry'

/**
 * Turns the pixels of a logo into shapes that stay sharp at any size. It looks for areas of one color,
 * or of colors that slowly change, and draws a line around each. A pixel on an edge is a mix of the two
 * colors next to it, and how much of each says exactly where the edge runs.
 */
export type Pixels = {
  data: Uint8ClampedArray
  width: number
  height: number
  blown?: number // how many times larger than the picture was, because then its edges are that much wider
}
export type Traced = {
  whole: string // the SVG
  left: number // where that starts on the picture, because empty room around it is left out
  top: number
  cut: string | null // without what lies all around the logo, or null when nothing does
  paper: boolean // whether that is almost white, like paper. Then it is no part of the logo
}

type Color = [r: number, g: number, b: number]
type Area = { color: Color; size: number; slope: Slope | null }
type Slope = { from: Point; to: Point; stops: { at: number; color: Color }[] }

const CLEAR = 0 // the first area is where there is nothing
const STEP = 9 // from 0 to 255: a larger step between two pixels is an edge
const SAME = 36 // colors closer than this are one color
const CREAM = 16 // but two large areas may be this close, like cream next to white
const LARGE = 0.003 // of the picture
const SOFT = 0.45 // an edge with less of a step than this share of the two colors is no edge
const FAR = 50 // a pixel further than this from every mix of colors is a thin line
const ELSEWHERE = 22 // how much better a color from further away has to fit
const MOST = 24 // areas; more is a photo
const MANY = 18 // areas; a logo hardly ever has this many

/** A photo has far too many colors to be drawn this way. */
export function trace({ data, width, height, blown = 1 }: Pixels): Traced | 'photo' {
  const wide = Math.max(1, Math.round(blown))
  let colors = soften(new Float32Array(data), data, width, height)
  for (let i = 1; i < wide; i++) colors = soften(colors, data, width, height)
  const { of, areas, busy } = findAreas(colors, data, width, height, wide)
  if (busy) return 'photo'
  const edges = settleEdges(colors, data, of, areas, width, height, 10 * wide)
  const small = Math.max(6, Math.round((width * height) / 60_000)) * (2 * wide - 1)
  dropSpecks(edges, width, height, small)
  dropShadows(edges, colors, areas, width, height, 2 * wide)
  dropSpecks(edges, width, height, small)

  const back = backOf(edges.of, areas, width, height)
  const shapes = areas
    .map((area, i) => ({ area, i, lines: i === CLEAR ? [] : outlines(edges, i, width, height, small, wide) }))
    .filter(({ lines }) => lines.length > 0)
    .map((shape) => ({ ...shape, size: Math.abs(shape.lines.reduce((sum, line) => sum + sizeOf(line), 0)) }))
    .sort((a, b) => b.size - a.size)
  if (shapes.length === 0) throw new Error('There is nothing on this picture')
  const rough = Math.max(1, blown / 2) // the pixels of a small picture left larger steps
  const rest = shapes.filter(({ i }) => i !== back)
  const [r, g, b] = areas[back].color
  const points = shapes.flatMap(({ lines }) => lines.flat())
  return {
    whole: write(shapes, rough),
    left: rangeOf(points.map(([x]) => x))[0],
    top: rangeOf(points.map(([, y]) => y))[0],
    cut: back === CLEAR || rest.length === 0 ? null : write(rest, rough),
    paper: Math.min(r, g, b) > 200 && Math.max(r, g, b) - Math.min(r, g, b) < 24,
  }
}

/** The shapes as an SVG, with the largest at the back and no empty room around them. */
function write(shapes: { area: Area; lines: Point[][] }[], rough: number): string {
  const points = shapes.flatMap(({ lines }) => lines.flat())
  const [left, right] = rangeOf(points.map(([x]) => x))
  const [top, bottom] = rangeOf(points.map(([, y]) => y))
  const move = ([x, y]: Point): Point => [x - left, y - top]
  const slopes: string[] = []
  const paths = shapes.map(({ area, lines }) => {
    let fill = hex(area.color)
    if (area.slope) {
      slopes.push(gradient(area.slope, `g${slopes.length + 1}`, move))
      fill = `url(#g${slopes.length})`
    }
    // The thin line in the same color closes the hairlines you would see between two shapes that touch.
    const d = lines.map((line) => pathOf(line.map(move), rough)).join('')
    return `  <path fill="${fill}" stroke="${fill}" d="${d}"/>\n`
  })
  const [width, height] = [right - left, bottom - top].map((side) => Math.ceil(side - 0.25))
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"` +
    ` fill-rule="evenodd" stroke-width="0.6" stroke-linejoin="round">\n` +
    `${slopes.length > 0 ? `  <defs>\n${slopes.join('')}  </defs>\n` : ''}${paths.join('')}</svg>\n`
  )
}

/** Averages every pixel with the ones around it, against the noise of a JPG. Takes 4 values a pixel, and gives 4. */
function soften(from: Float32Array, data: Uint8ClampedArray, width: number, height: number) {
  const colors = new Float32Array(from.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let [r, g, b, sum] = [0, 0, 0, 0]
      for (let j = Math.max(0, y - 1); j <= Math.min(height - 1, y + 1); j++) {
        for (let i = Math.max(0, x - 1); i <= Math.min(width - 1, x + 1); i++) {
          const at = (j * width + i) * 4
          const weight = data[at + 3] * (i === x ? 2 : 1) * (j === y ? 2 : 1) // what you can see through has no color
          r += from[at] * weight
          g += from[at + 1] * weight
          b += from[at + 2] * weight
          sum += weight
        }
      }
      if (sum === 0) continue
      const to = (y * width + x) * 4
      colors[to] = r / sum
      colors[to + 1] = g / sum
      colors[to + 2] = b / sum
    }
  }
  return colors
}

/** Areas without an edge in them. `of` has the area of every pixel, or -1 for the ones on an edge. */
function findAreas(colors: Float32Array, data: Uint8ClampedArray, width: number, height: number, wide: number) {
  const count = width * height
  const of = new Int16Array(count).fill(-1)
  const calm = new Uint8Array(count) // 1 for a color, 2 for nothing
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = y * width + x
      const alpha = data[at * 4 + 3]
      if (alpha < 12) calm[at] = 2
      else if (alpha > 243) {
        const [right, down] = [y * width + Math.min(width - 1, x + wide), Math.min(height - 1, y + wide) * width + x]
        const [left, up] = [y * width + Math.max(0, x - wide), Math.max(0, y - wide) * width + x]
        if (between(colors, left, right) < STEP && between(colors, up, down) < STEP) calm[at] = 1
      }
    }
  }

  const nothing: Area = { color: [255, 255, 255], size: 0, slope: null }
  const found: { area: Area; pixels: Int32Array }[] = []
  const seen = new Uint8Array(count)
  const queue = new Int32Array(count)
  const least = Math.max(8, Math.round(count / 80_000))
  for (let start = 0; start < count; start++) {
    if (calm[start] === 2) {
      of[start] = CLEAR
      nothing.size += 1
    }
    if (calm[start] !== 1 || seen[start]) continue
    let end = 1
    queue[0] = start
    seen[start] = 1
    for (let next = 0; next < end; next++) {
      const at = queue[next]
      const x = at % width
      for (const near of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
        if (near < 0 || near >= count || seen[near] || calm[near] !== 1) continue
        seen[near] = 1
        queue[end++] = near
      }
    }
    if (end < least) continue
    const pixels = queue.slice(0, end)
    found.push({ area: describe(pixels, colors, width), pixels })
  }

  // Letters of one color are separate areas, but one shape.
  found.sort((a, b) => b.area.size - a.area.size)
  const areas = [nothing]
  let left = 0
  const large = (area: Area) => area.size > count * LARGE
  const limit = (a: Area, b: Area) => (large(a) && large(b) ? CREAM : SAME)
  for (const { area, pixels } of found) {
    const closest = area.slope ? -1 : nearest(area.color, areas, (a) => !a.slope)
    let same = closest > CLEAR && apart(areas[closest].color, area.color) < limit(areas[closest], area) ? closest : -1
    if (same < 0 && areas.length > MOST) {
      left += area.size
      same = nearest(area.color, areas)
    }
    if (same < 0) same = areas.push(area) - 1
    else if (!areas[same].slope) {
      const known = areas[same]
      const share = area.size / (known.size + area.size)
      known.color = known.color.map((c, i) => c + (area.color[i] - c) * share) as Color
      known.size += area.size
    }
    for (const at of pixels) of[at] = same
  }
  const edges = of.reduce((sum, area) => sum + (area < 0 ? 1 : 0), 0)
  // Around a photo that is cut out there can be a lot of nothing or paper, and that says nothing about the photo.
  const rest = count - areas.reduce((sum, area) => Math.max(sum, area.size), 0)
  const cutOut = areas.length > MANY && edges > rest * 0.3
  return { of, areas, busy: left > count * 0.02 || edges > count * 0.45 || cutOut }
}

/** The color of an area or, when it slowly changes, how it goes from one side to the other. */
function describe(pixels: Int32Array, colors: Float32Array, width: number): Area {
  const size = pixels.length
  const every = Math.max(1, Math.floor(size / 4000))
  const mean = [0, 0, 0, 0, 0] // x, y, r, g, b
  let n = 0
  for (let i = 0; i < size; i += every, n++) {
    const at = pixels[i]
    const values = [at % width, Math.floor(at / width), colors[at * 4], colors[at * 4 + 1], colors[at * 4 + 2]]
    values.forEach((value, k) => (mean[k] += value))
  }
  mean.forEach((sum, k) => (mean[k] = sum / n))
  let [xx, xy, yy, spread] = [0, 0, 0, 0]
  const [cx, cy] = [[0, 0, 0], [0, 0, 0]]
  for (let i = 0; i < size; i += every) {
    const at = pixels[i]
    const [x, y] = [(at % width) - mean[0], Math.floor(at / width) - mean[1]]
    xx += x * x
    xy += x * y
    yy += y * y
    for (let c = 0; c < 3; c++) {
      const value = colors[at * 4 + c] - mean[c + 2]
      cx[c] += x * value
      cy[c] += y * value
      spread += value * value
    }
  }
  const area: Area = { color: mean.slice(2) as Color, size, slope: null }
  const room = xx * yy - xy * xy
  if (Math.sqrt(spread / n) < 9 || room < 1 || size < 200) return area

  // The direction in which the three colors together change the most.
  let [a, b, d] = [0, 0, 0]
  for (let c = 0; c < 3; c++) {
    const [gx, gy] = [(cx[c] * yy - cy[c] * xy) / room, (cy[c] * xx - cx[c] * xy) / room]
    a += gx * gx
    b += gx * gy
    d += gy * gy
  }
  const angle = Math.atan2(2 * b, a - d) / 2
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
  const along = (at: number) => ((at % width) - mean[0]) * dx + (Math.floor(at / width) - mean[1]) * dy
  let [low, high] = [Infinity, -Infinity]
  for (let i = 0; i < size; i += every) {
    low = Math.min(low, along(pixels[i]))
    high = Math.max(high, along(pixels[i]))
  }
  const parts = Array.from({ length: 7 }, () => [0, 0, 0, 0, 0])
  for (let i = 0; i < size; i += every) {
    const at = pixels[i]
    const share = (along(at) - low) / (high - low || 1)
    const part = parts[Math.min(6, Math.floor(share * 7))]
    part[0] += 1
    part[1] += share
    for (let c = 0; c < 3; c++) part[c + 2] += colors[at * 4 + c]
  }
  const stops = parts.filter(([many]) => many > 0).map(([many, share, ...sums]) => ({ at: share / many, color: sums.map((s) => s / many) as Color }))
  const spot = (t: number): Point => [mean[0] + dx * t + 0.5, mean[1] + dy * t + 0.5]
  area.slope = { from: spot(low), to: spot(high), stops }
  return area
}

/** What every pixel is made of: `share` of one area, and the rest of another. */
type Mix = { of: Int16Array; other: Int16Array; share: Float32Array }

function settleEdges(colors: Float32Array, data: Uint8ClampedArray, of: Int16Array, areas: Area[], width: number, height: number, reach: number): Mix {
  const count = width * height
  const own = (at: number): Color => [colors[at * 4], colors[at * 4 + 1], colors[at * 4 + 2]]
  let near = aroundEdges(of, width, height, reach)

  /** The two areas that together make the color of this pixel. */
  function mixOf(at: number) {
    const mine = own(at)
    const [x, y] = [at % width, Math.floor(at / width)]
    const here = near(at).filter((area) => area > CLEAR)
    const best = { one: CLEAR, two: CLEAR, part: 0, away: Infinity }
    const look = (from: number[], all: number[], extra: number) => {
      for (const one of from) {
        const first = colorAt(areas[one], x, y)
        for (const two of all) {
          const { away, part } = toMix(mine, first, two === one ? first : colorAt(areas[two], x, y))
          if (away + extra < best.away) Object.assign(best, { one, two, part, away: away + extra })
        }
      }
    }
    look(here, here, 0)
    // Letters can be so thin that their color is only somewhere else.
    if (best.away > ELSEWHERE) look(here.length > 0 ? here : every, every, ELSEWHERE)
    return best
  }
  let every = areas.map((_, i) => i).slice(1)

  // A thin line has no pixel that is not on an edge. Its color is the one most of those pixels have.
  const lost: number[] = []
  for (let at = 0; at < count; at++) {
    if (of[at] < 0 && data[at * 4 + 3] > 200 && mixOf(at).away > FAR) lost.push(at)
  }
  if (lost.length > count / 4000) {
    // Halfway to the paper is not a color of its own.
    const found = common(lost.map(own), areas)
    const all = [...found, ...areas.slice(1).map((area) => area.color)]
    const isMix = (one: Color) =>
      all.some((a) => all.some((b) => a !== one && b !== one && apart(a, one) > SAME && apart(b, one) > SAME && toMix(one, a, b).away < SAME * 1.5))
    const extra = found.filter((one, i) => !isMix(one) && nearestTo(one, areas) > SAME && !found.slice(0, i).some((other) => apart(one, other) < FAR))
    for (const one of extra) if (areas.length <= MOST) areas.push({ color: one, size: 0, slope: null })
    for (const at of lost) {
      const mine = own(at)
      const best = nearest(mine, areas)
      if (best > CLEAR && apart(mine, areas[best].color) < SAME) of[at] = best
    }
    every = areas.map((_, i) => i).slice(1)
    near = aroundEdges(of, width, height, reach)
  }

  const mix: Mix = { of: new Int16Array(count), other: new Int16Array(count), share: new Float32Array(count).fill(1) }
  for (let at = 0; at < count; at++) {
    if (of[at] >= 0) {
      mix.of[at] = of[at]
      continue
    }
    const alpha = data[at * 4 + 3] / 255
    let { one, two, part } = mixOf(at)
    if (part > 0.5) [one, two, part] = [two, one, 1 - part]
    let share = 1 - part
    if (alpha < 0.96) [two, share] = [CLEAR, alpha]
    if (share < 0.5) [one, two, share] = [two, one, 1 - share]
    mix.of[at] = one
    mix.other[at] = two
    mix.share[at] = share
  }
  return mix
}

/** For a pixel on an edge: the areas it lies between, at most three. They spread over the edge, a pixel at a time. */
function aroundEdges(of: Int16Array, width: number, height: number, reach: number) {
  const places = new Int32Array(of.length).fill(-1)
  const edges: number[] = []
  of.forEach((area, at) => {
    if (area < 0) places[at] = edges.push(at) - 1
  })
  let known = new Int16Array(edges.length * 3).fill(-1)
  const second = new Uint8Array(edges.length) // when it found its second area
  for (let far = 1; far <= reach; far++) {
    const next = known.slice()
    edges.forEach((at, i) => {
      // Both sides of the edge are about as far away. What comes later lies behind them.
      if (second[i] > 0 && far > second[i] + 2) return
      const x = at % width
      const add = (area: number) => {
        for (let k = i * 3; k < i * 3 + 3; k++) {
          if (next[k] === area) return
          if (next[k] >= 0) continue
          next[k] = area
          if (k === i * 3 + 1) second[i] = far
          return
        }
      }
      for (const beside of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
        if (beside < 0 || beside >= width * height) continue
        if (of[beside] >= 0) add(of[beside])
        else for (let k = places[beside] * 3, end = k + 3; k < end && known[k] >= 0; k++) add(known[k])
      }
    })
    known = next
  }
  return (at: number) => {
    const from = places[at] * 3
    return from < 0 ? [] : [...known.subarray(from, from + 3)].filter((area) => area >= 0)
  }
}

/** How far a color is from being a mix of two others, and how much of the second is in it. */
function toMix([r, g, b]: Color, one: Color, two: Color) {
  const [x, y, z] = [two[0] - one[0], two[1] - one[1], two[2] - one[2]]
  const length = x * x + y * y + z * z
  const dot = (r - one[0]) * x + (g - one[1]) * y + (b - one[2]) * z
  const part = length === 0 ? 0 : Math.min(1, Math.max(0, dot / length))
  return { part, away: Math.hypot(r - one[0] - x * part, g - one[1] - y * part, b - one[2] - z * part) }
}

/** The colors that most of these have. */
function common(colors: Color[], areas: Area[]): Color[] {
  const found: Color[] = []
  let rest = colors
  while (found.length < 6 && rest.length > colors.length * 0.08) {
    const boxes = new Map<number, Color[]>()
    for (const color of rest) {
      const box = (color[0] >> 5) * 64 + (color[1] >> 5) * 8 + (color[2] >> 5)
      const others = boxes.get(box)
      if (others) others.push(color)
      else boxes.set(box, [color])
    }
    const most = meanOf([...boxes.values()].reduce((a, b) => (b.length > a.length ? b : a)))
    // A thin line is only fully its own color in the middle.
    const alike = rest.filter((one) => apart(one, most) < FAR).sort((a, b) => nearestTo(b, areas) - nearestTo(a, areas))
    const color = meanOf(alike.slice(0, Math.ceil(alike.length / 3)))
    found.push(color)
    rest = rest.filter((one) => apart(one, color) >= FAR && apart(one, most) >= FAR)
  }
  return found
}

const meanOf = (colors: Color[]) => [0, 1, 2].map((c) => colors.reduce((sum, one) => sum + one[c], 0) / colors.length) as Color

/** Dots too small to belong to a logo become part of what is around them. */
function dropSpecks({ of, share }: Mix, width: number, height: number, small: number) {
  const count = width * height
  const seen = new Uint8Array(count)
  const queue = new Int32Array(count)
  for (let start = 0; start < count; start++) {
    if (seen[start]) continue
    let end = 1
    queue[0] = start
    seen[start] = 1
    const beside = new Map<number, number>()
    for (let next = 0; next < end; next++) {
      const at = queue[next]
      const x = at % width
      for (const near of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
        if (near < 0 || near >= count) continue
        if (of[near] !== of[start]) beside.set(of[near], (beside.get(of[near]) ?? 0) + 1)
        else if (!seen[near]) {
          seen[near] = 1
          queue[end++] = near
        }
      }
    }
    if (end >= small || beside.size === 0) continue
    const [into] = [...beside].reduce((a, b) => (b[1] > a[1] ? b : a))
    for (let i = 0; i < end; i++) {
      of[queue[i]] = into
      share[queue[i]] = 1
    }
  }
}

/** A shadow or a glow fades out, so it has no outline. It would only leave crumbs around the logo. */
function dropShadows({ of, share }: Mix, colors: Float32Array, areas: Area[], width: number, height: number, reach: number) {
  const count = width * height
  const seen = new Uint8Array(count)
  const queue = new Int32Array(count)
  for (let start = 0; start < count; start++) {
    if (seen[start]) continue
    const mine = of[start]
    let end = 1
    queue[0] = start
    seen[start] = 1
    const beside = new Map<number, { all: number; soft: number }>()
    for (let next = 0; next < end; next++) {
      const at = queue[next]
      const [x, y] = [at % width, Math.floor(at / width)]
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        if (x + dx < 0 || y + dy < 0 || x + dx >= width || y + dy >= height) continue
        const near = at + dy * width + dx
        if (of[near] === mine) {
          if (!seen[near]) {
            seen[near] = 1
            queue[end++] = near
          }
          continue
        }
        const side = beside.get(of[near]) ?? { all: 0, soft: 0 }
        beside.set(of[near], side)
        side.all += 1
        if (mine === CLEAR || of[near] === CLEAR) continue
        // The largest step there is in a few pixels, from inside this one to inside the other.
        const [inside, outside] = [walk(at, -dx, -dy, mine), walk(near, dx, dy, of[near])]
        const most = Math.max(...inside.flatMap((a) => outside.map((b) => away(a, b))))
        if (most < SOFT * apart(colorAt(areas[mine], x, y), colorAt(areas[of[near]], x + dx, y + dy))) side.soft += 1
      }
    }
    if (end > count * LARGE * 4) continue
    const border = [...beside.values()].reduce((sum, { all }) => sum + all, 0)
    const [into, { soft }] = [...beside].reduce((a, b) => (b[1].soft > a[1].soft ? b : a), [-1, { all: 0, soft: 0 }])
    if (into < 0 || soft < border * 0.25) continue
    for (let i = 0; i < end; i++) {
      of[queue[i]] = into
      share[queue[i]] = 1
    }
  }

  function walk(from: number, dx: number, dy: number, area: number) {
    const spots = [from]
    for (let k = 1; k <= reach; k++) {
      const [x, y] = [(from % width) + dx * k, Math.floor(from / width) + dy * k]
      if (x < 0 || y < 0 || x >= width || y >= height || of[y * width + x] !== area) break
      spots.push(y * width + x)
    }
    return spots
  }
  function away(a: number, b: number) {
    return Math.hypot(colors[a * 4] - colors[b * 4], colors[a * 4 + 1] - colors[b * 4 + 1], colors[a * 4 + 2] - colors[b * 4 + 2])
  }
}

/** The area that lies all around the logo, such as white paper. */
function backOf(of: Int16Array, areas: Area[], width: number, height: number) {
  const sides = new Map<number, number>()
  const count = (at: number) => sides.set(of[at], (sides.get(of[at]) ?? 0) + 1)
  for (let x = 0; x < width; x++) [x, (height - 1) * width + x].forEach(count)
  for (let y = 0; y < height; y++) [y * width, y * width + width - 1].forEach(count)
  const [most, many] = [...sides].reduce((a, b) => (b[1] > a[1] ? b : a))
  const others = areas.some((_, i) => i !== CLEAR && i !== most && of.includes(i))
  return others && many > (width + height) * 2 * 0.9 ? most : CLEAR
}

/** The lines around an area, also those around the holes in it. */
function outlines({ of, other, share }: Mix, area: number, width: number, height: number, small: number, wide: number): Point[][] {
  // One pixel of nothing around the picture, so that every line closes.
  const [w, h] = [width + 2, height + 2]
  let raw = new Float32Array(w * h)
  let any = false
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = y * width + x
      const part = of[at] === area ? share[at] : other[at] === area ? 1 - share[at] : 0
      if (part === 0) continue
      raw[(y + 1) * w + x + 1] = part
      any = true
    }
  }
  if (!any) return []
  for (let i = 0; i < wide; i++) raw = blur(raw, w, h)
  // Makes thin lines stand out more, so that they do not break. A straight edge stays where it is.
  let calm = raw
  for (let i = 0; i < 3 * wide; i++) calm = blur(calm, w, h)
  for (let at = 0; at < raw.length; at++) raw[at] += 0.9 * (raw[at] - calm[at])
  const lines: Point[][] = []
  const done = new Uint8Array(w * h) // the edges to the right of a point that a line already went through
  const is = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && raw[y * w + x] >= 0.5
  const value = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : raw[y * w + x])
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w - 1; x++) {
      // A line starts where you go into the area from the left, or out of it, and keeps the area on one side.
      if (is(x, y) === is(x + 1, y) || done[y * w + x]) continue
      const line: Point[] = []
      let [ax, ay, bx, by] = is(x, y) ? [x, y, x + 1, y] : [x + 1, y, x, y] // a is inside, b is outside
      const start = `${ax} ${ay} ${bx} ${by}`
      do {
        if (ay === by) done[ay * w + Math.min(ax, bx)] = 1
        const [inside, outside] = [value(ax, ay), value(bx, by)]
        const t = (inside - 0.5) / (inside - outside || 1)
        line.push([ax + (bx - ax) * t - 0.5, ay + (by - ay) * t - 0.5])
        // Turn around the area: the two points one step further, to the left of the way out.
        const [sx, sy] = [by - ay, ax - bx]
        const [cx, cy, dx, dy] = [ax + sx, ay + sy, bx + sx, by + sy]
        if (!is(cx, cy)) [bx, by] = [cx, cy]
        else if (!is(dx, dy)) [ax, ay, bx, by] = [cx, cy, dx, dy]
        else [ax, ay] = [dx, dy]
      } while (`${ax} ${ay} ${bx} ${by}` !== start)
      if (Math.abs(sizeOf(line)) >= small) lines.push(calmed(line))
    }
  }
  return lines
}

function blur(from: Float32Array<ArrayBuffer>, width: number, height: number) {
  const across = from.slice()
  const down = from.slice()
  for (let at = 1; at < from.length - 1; at++) across[at] = (from[at - 1] + 2 * from[at] + from[at + 1]) / 4
  for (let at = width; at < width * (height - 1); at++) down[at] = (across[at - width] + 2 * across[at] + across[at + width]) / 4
  return down
}

/** Takes out what is left of the pixels, a little at a time so that nothing gets smaller. */
function calmed(line: Point[]): Point[] {
  let points = line
  for (const pull of [0.5, -0.52, 0.5, -0.52]) {
    points = points.map(([x, y], i) => {
      const [before, after] = [points.at(i - 1)!, points[(i + 1) % points.length]]
      return [x + ((before[0] + after[0]) / 2 - x) * pull, y + ((before[1] + after[1]) / 2 - y) * pull]
    })
  }
  return points
}

const TURN = 0.5 // how far it has to turn, in radians
const EVERY = 3 // points; what is in between only says something about the pixels

/** As few curves and straight lines as it takes, with the corners sharp. */
function pathOf(line: Point[], rough: number): string {
  // Points on each side of a corner: that the pixels made round, and that say which way the line goes.
  // Small letters need all their detail.
  const n = line.length
  const loose = Math.max(1, Math.min(rough, n / 260))
  const [near, half, look] = [3, 6, 9].map((points) => Math.round(points * loose))
  const stray = 0.4 * loose // px that a curve may be off
  const at = (i: number) => line[((i % n) + n) % n]
  const heading = (from: number, to: number): Point => {
    const [[ax, ay], [bx, by]] = [at(from), at(to)]
    const length = Math.hypot(bx - ax, by - ay) || 1
    return [(bx - ax) / length, (by - ay) / length]
  }
  // A small circle turns as much as a corner does, but it keeps turning.
  const turns = line.map((_, i) => {
    const ways = [heading(i - look, i - half), heading(i - half, i - near), heading(i + near, i + half), heading(i + half, i + look)]
    const [before, here, after] = [0, 1, 2].map((k) => {
      const [a, b] = [ways[k], ways[k + 1]]
      return Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])
    })
    const side = Math.sign(here)
    return Math.abs(here) - 1.5 * Math.max(0, side * (before + after))
  })
  const corners: { i: number; spot: Point }[] = []
  if (n > 4 * look) {
    turns.forEach((turn, i) => {
      if (turn < TURN) return
      for (let k = 1; k <= half; k++) if (turns[(i + k) % n] > turn || turns[(i - k + n) % n] >= turn) return
      corners.push({ i, spot: sharp(at(i - look), at(i - near), at(i + near), at(i + look), at(i), 4 * loose) })
    })
  }

  if (corners.length === 0) {
    // Round everywhere: both ends go the same way, or you would see where they meet.
    const way = heading(-5, 5)
    const round = [...line.filter((_, i) => i % EVERY === 0 && i < n - 1), line[0]]
    return `M${text(line[0])}${curves(round, stray, way, [-way[0], -way[1]])}Z`
  }
  let path = `M${text(corners[0].spot)}`
  corners.forEach(({ i, spot }, k) => {
    const next = corners[(k + 1) % corners.length]
    const end = next.i > i ? next.i : next.i + n
    const middle: Point[] = []
    for (let j = i + near; j <= end - near; j += EVERY) middle.push(at(j))
    path += curves([spot, ...middle, next.spot], stray)
  })
  return `${path}Z`
}

function curves(points: Point[], stray: number, out?: Point, back?: Point): string {
  const [first, last] = [points[0], points[points.length - 1]]
  const [dx, dy] = [last[0] - first[0], last[1] - first[1]]
  const length = Math.hypot(dx, dy)
  const straight = length > 0 && points.every(([x, y]) => Math.abs((x - first[0]) * dy - (y - first[1]) * dx) / length < stray)
  if (straight) return `L${text(last)}`
  const to = (from: Point, far: Point): Point => {
    const size = Math.hypot(far[0] - from[0], far[1] - from[1]) || 1
    return [(far[0] - from[0]) / size, (far[1] - from[1]) / size]
  }
  const reach = Math.min(3, points.length - 1)
  const fitted = fitCubic<Point>(points, out ?? to(first, points[reach]), back ?? to(last, points[points.length - 1 - reach]), stray ** 2)
  return fitted.map(([, a, b, end]) => `C${text(a)} ${text(b)} ${text(end)}`).join('')
}

/** Where the lines on both sides of a corner would meet. */
function sharp(a: Point, b: Point, c: Point, d: Point, now: Point, reach: number): Point {
  const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], c[0] - d[0], c[1] - d[1]]
  const cross = ux * vy - uy * vx
  if (Math.abs(cross) < 1e-6) return now
  const t = ((d[0] - a[0]) * vy - (d[1] - a[1]) * vx) / cross
  const spot: Point = [a[0] + ux * t, a[1] + uy * t]
  return Math.hypot(spot[0] - now[0], spot[1] - now[1]) < reach ? spot : now
}

function gradient({ from, to, stops }: Slope, id: string, move: (point: Point) => Point) {
  const [[x1, y1], [x2, y2]] = [move(from), move(to)].map((point) => point.map(short))
  const all = stops.map(({ at, color }) => `<stop offset="${Math.round(at * 100)}%" stop-color="${hex(color)}"/>`).join('')
  return `    <linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${all}</linearGradient>\n`
}

/** The color an area has at one spot. */
function colorAt({ color, slope }: Area, x: number, y: number): Color {
  if (!slope) return color
  const { from, to, stops } = slope
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  const t = ((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy || 1)
  const after = stops.findIndex((stop) => stop.at >= t)
  if (after === 0) return stops[0].color
  if (after < 0) return stops[stops.length - 1].color
  const [a, b] = [stops[after - 1], stops[after]]
  const share = (t - a.at) / (b.at - a.at || 1)
  return a.color.map((c, i) => c + (b.color[i] - c) * share) as Color
}

const apart = (a: Color, b: Color) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

function between(colors: Float32Array, a: number, b: number) {
  let most = 0
  for (let c = 0; c < 3; c++) most = Math.max(most, Math.abs(colors[a * 4 + c] - colors[b * 4 + c]))
  return most
}

/** The area with the color closest to this one, of those that `may`. Never the one where there is nothing. */
function nearest(color: Color, areas: Area[], may: (area: Area) => boolean = () => true) {
  let best = -1
  areas.forEach((area, i) => {
    if (i !== CLEAR && may(area) && (best < 0 || apart(color, area.color) < apart(color, areas[best].color))) best = i
  })
  return best
}

function nearestTo(color: Color, areas: Area[]) {
  const best = nearest(color, areas)
  return best < 0 ? Infinity : apart(color, areas[best].color)
}

function sizeOf(line: Point[]) {
  let size = 0
  line.forEach(([x, y], i) => {
    const [nx, ny] = line[(i + 1) % line.length]
    size += x * ny - nx * y
  })
  return size / 2
}

function rangeOf(values: number[]): [number, number] {
  let [low, high] = [Infinity, -Infinity]
  for (const value of values) {
    low = Math.min(low, value)
    high = Math.max(high, value)
  }
  return [low, high]
}

const short = (value: number) => Math.round(value * 10) / 10
const text = ([x, y]: Point) => `${short(x)} ${short(y)}`

/** Almost white and almost black were white and black, before a camera or a JPG. */
function hex(color: Color) {
  const exact = color.every((c) => c > 249) ? [255, 255, 255] : color.every((c) => c < 7) ? [0, 0, 0] : color.map(Math.round)
  return `#${exact.map((c) => c.toString(16).padStart(2, '0')).join('')}`
}
