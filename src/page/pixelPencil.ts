const CELL = 11
const COLORS = ['#0a21b8', '#0f2ef1', '#3c58ff'] // the sides of a pencil

/** The color of a spot on a pencil: `along` goes from -1 (rubber) to 1 (tip), `across` from -1 to 1. */
function colorAt(along: number, across: number): string | null {
  const width = along > 0.45 ? (1 - along) / 0.55 : 1 // the sharpened end gets narrower
  if (Math.abs(along) > 1 || Math.abs(across) > width) return null
  if (along > 0.84) return '#121212'
  if (along > 0.45) return '#ffe0a3'
  if (along < -0.8) return '#ff8fb0'
  if (along < -0.68) return '#ffffff'
  return COLORS[Math.floor(((across / width + 1) / 2) * 2.99)]
}

/** A pencil made of little squares, like the ones on our home page: one path for each color. */
export function pencilAt(x: number, y: number, tall: number, lean: number): [color: string, path: string][] {
  const [half, thick] = [tall / 2, tall * 0.14]
  const [ax, ay] = [Math.sin(lean), -Math.cos(lean)] // the way the tip points
  const reach = Math.ceil((half + thick) / CELL)
  const paths = new Map<string, string>()
  for (let row = -reach; row <= reach; row++) {
    for (let column = -reach; column <= reach; column++) {
      const [dx, dy] = [column * CELL, row * CELL]
      const color = colorAt((dx * ax + dy * ay) / half, (dy * ax - dx * ay) / thick)
      if (color) paths.set(color, `${paths.get(color) ?? ''}M${Math.round(x + dx)} ${Math.round(y + dy)}h9v9h-9z`)
    }
  }
  return [...paths]
}
