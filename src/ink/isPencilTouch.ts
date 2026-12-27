/**
 * Safari says what touched the glass: 'stylus' for the Pencil, 'direct' for skin.
 * It is Safari's own addition, so check that it exists before reading it.
 */
export function isPencilTouch(touches: ArrayLike<object>) {
  return Array.from(touches).some(
    (touch) => 'touchType' in touch && touch.touchType === 'stylus',
  )
}
