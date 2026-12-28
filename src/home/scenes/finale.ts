import { clamp, ease } from '../motion'
import { find, isPaused, risen, through, type Scene } from '../scene'
import { COLOR } from '../shapes'

const FRAME = 40 // milliseconds between drawings; the dots look better a little jumpy, and it saves battery
const WORDS = ['From', 'your', 'hand', 'to', 'the', 'web']

const root = find('#finale')
const canvas = find<HTMLCanvasElement>('#dots')
const pen = canvas.getContext('2d')
const card = find('#end-card')
const line = find('#arc')
line.innerHTML = WORDS.map((word) => `<b>${word} </b>`).join('')
const words = ([...line.children] as HTMLElement[]).map((el) => ({ el, far: 0 }))

type Grid = { cell: number; columns: number; rows: number; width: number; height: number; order: Float32Array }
type Pencil = { x: number; y: number; start: number }
let grid: Grid = { cell: 1, columns: 0, rows: 0, width: 0, height: 0, order: new Float32Array() }
let drawn = 0
let time = 0.9 // which way the pencils point

function layout() {
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  const sharp = Math.min(2, devicePixelRatio)
  const cell = width < 760 ? 8 : 11
  canvas.width = width * sharp
  canvas.height = height * sharp
  pen?.setTransform(sharp, 0, 0, sharp, 0, 0)
  const columns = Math.ceil(width / cell)
  const rows = Math.ceil(height / cell)
  grid = { cell, columns, rows, width, height, order: Float32Array.from({ length: columns * rows }, Math.random) }
  // Words further from the middle of the screen rise later and hang lower.
  for (const word of words)
    word.far = (Math.abs(word.el.offsetLeft + word.el.offsetWidth / 2 - width / 2) / width) * 5.4
  drawn = 0
}

/** Fills the screen with squares, from the bottom up, with two tumbling pencils made of the same squares. */
function drawDots(pen: CanvasRenderingContext2D, now: number, fill: number) {
  const { cell, columns, rows, width, height, order } = grid
  const shown = (x: number, y: number) => fill >= 1 || order[y * columns + x] + (1 - y / rows) * 0.9 < fill * 1.95

  pen.fillStyle = COLOR.sky
  if (fill >= 1) pen.fillRect(0, 0, width, height)
  else {
    pen.beginPath()
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) if (shown(x, y)) pen.rect(x * cell, y * cell, cell + 0.5, cell + 0.5)
    pen.fill()
  }

  const upright = height > width
  const size = upright ? Math.min(width * 0.62, height * 0.21) : Math.min(height * 0.74, width * 0.3)
  const pencils: Pencil[] = upright
    ? [
        { x: 0.5, y: 0.12, start: 0 },
        { x: 0.5, y: 0.885, start: 2 },
      ]
    : [
        { x: 0.125, y: 0.5, start: 0 },
        { x: 0.875, y: 0.5, start: 2.2 },
      ]
  if (!isPaused()) time = now / 1500
  const squares = new Map<string, [number, number][]>()

  for (const { x: px, y: py, start } of pencils) {
    const centreX = width * px
    const centreY = height * py
    const lean = (upright ? Math.PI / 2 : 0) + Math.sin(time * 0.8 + start) * 0.55
    const radius = size * 0.14
    const half = (size / 2) * (0.82 + 0.18 * Math.cos(time * 0.6 + start)) // shorter when it tips towards you
    const [ax, ay] = [Math.sin(lean), -Math.cos(lean)] // the way the tip points
    const reach = Math.ceil((half + radius) / cell)
    const [cx, cy] = [Math.floor(centreX / cell), Math.floor(centreY / cell)]
    for (let y = Math.max(0, cy - reach); y <= Math.min(rows - 1, cy + reach); y++) {
      for (let x = Math.max(0, cx - reach); x <= Math.min(columns - 1, cx + reach); x++) {
        if (!shown(x, y)) continue
        const dx = (x + 0.5) * cell - centreX
        const dy = (y + 0.5) * cell - centreY
        const color = pencilColor((dx * ax + dy * ay) / half, (dy * ax - dx * ay) / radius, time * 2.2)
        if (!color) continue
        if (!squares.has(color)) squares.set(color, [])
        squares.get(color)!.push([x, y])
      }
    }
  }
  for (const [color, list] of squares) {
    pen.fillStyle = color
    pen.beginPath()
    for (const [x, y] of list) pen.rect((x + 0.1) * cell, (y + 0.1) * cell, cell * 0.8, cell * 0.8)
    pen.fill()
  }
}

/** The color of a spot on a pencil: `along` runs from -1 (rubber) to 1 (tip), `across` from -1 to 1. */
function pencilColor(along: number, across: number, roll: number): string | null {
  if (Math.abs(along) > 1) return null
  const width = along > 0.45 ? (1 - along) / 0.55 : 1 // the sharpened end gets narrower
  if (Math.abs(across) > width) return null
  if (along > 0.84) return COLOR.ink
  if (along > 0.45) return '#ffe0a3'
  if (along < -0.8) return COLOR.rose
  if (along < -0.68) return COLOR.white
  const side = Math.floor((Math.asin(across / width) + roll + 50) / (Math.PI / 3)) % 3
  return ['#0a21b8', COLOR.blue, '#3c58ff'][side]
}

function draw(now: number) {
  const p = through(root)
  const rise = risen(root)
  const away = ease(clamp((p - 0.4) / 0.22)) * innerHeight * 0.75
  for (const { el, far } of words) {
    const come = ease(clamp(rise * 1.5 - far * 0.14))
    const hang = (1 - clamp(p / 0.3)) * far * far * 9
    el.style.transform = `translateY(${(1 - come) * (120 + far * 90) + hang - away}px)`
  }
  const up = ease(clamp((p - 0.5) / 0.3))
  card.style.visibility = up ? 'visible' : 'hidden'
  card.style.transform = `translate(-50%,calc(-50% + ${(1 - up) * innerHeight * 0.85}px)) rotate(${(1 - up) * -7}deg)`

  if (pen && (isPaused() || now - drawn > FRAME)) {
    drawn = now
    const fill = clamp((p - 0.08) / 0.42)
    pen.clearRect(0, 0, grid.width, grid.height)
    if (fill) drawDots(pen, now, fill)
  }
  return !isPaused()
}

export const finale: Scene = { root, layout, draw }
