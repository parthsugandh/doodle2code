type Box = { left: number; top: number; width: number }

/**
 * Turns a spot on the screen into a spot on the page. The page may be scrolled and
 * scaled, so measure from its corner, then undo the scaling.
 * `shown` is where the page is on screen; `pageWidth` is its width before scaling.
 */
export function toPagePoint(
  screen: { clientX: number; clientY: number },
  shown: Box,
  pageWidth: number,
): [x: number, y: number] {
  const scale = shown.width / pageWidth
  return [(screen.clientX - shown.left) / scale, (screen.clientY - shown.top) / scale]
}
