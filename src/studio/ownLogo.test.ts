import { describe, expect, it } from 'vitest'
import { around, lookAt } from './ownLogo'
import { picturesIn, SAMPLE_SITE } from './site'
import { createContent } from './things'

/** A picture of 6 by 4 where only the middle has a color. */
function picture(color: number[], around = [0, 0, 0, 0]) {
  const pixels = Array.from({ length: 24 }, (_, i) => {
    const [x, y] = [i % 6, Math.floor(i / 6)]
    return x >= 2 && x <= 4 && y >= 1 && y <= 2 ? color : around
  })
  return new Uint8ClampedArray(pixels.flat())
}

describe('your own logo', () => {
  it('loses the empty room around it', () => {
    expect(lookAt(picture([20, 40, 200, 255]), 6)).toEqual({ left: 2, top: 1, width: 3, height: 2, clear: true, light: false })
    expect(lookAt(picture([0, 0, 0, 0]), 6)).toBe(null)
  })
  it('is light when it would be lost on white', () => {
    expect(lookAt(picture([255, 255, 255, 255]), 6)!.light).toBe(true)
  })
  it('knows a photo by having no see-through parts', () => {
    expect(lookAt(picture([0, 0, 0, 255], [255, 255, 255, 255]), 6)).toMatchObject({ width: 6, height: 4, clear: false })
  })
  it('takes along what is next to it', () => {
    const at = (x: number, behind = false) =>
      createContent({ type: 'picture', file: `at ${x}`, about: '', behind, width: 100, height: 100 }, 'slide-1', [x, 100])
    const [first, second, third, far, back] = [at(100), at(230), at(360), at(700), at(380, true)]
    expect(around(second, [first, second, third, far, back])).toEqual([first, second, third])
    expect(around(far, [first, second, third, far, back])).toEqual([far])
  })
  it('goes along with the pictures of the website', () => {
    const photo = createContent({ type: 'picture', file: 'photo', about: '', behind: false, width: 100, height: 100 }, 'slide-1', [0, 0])
    const names = picturesIn({ ...SAMPLE_SITE, logo: { file: 'mine', width: 10, height: 10, drawn: [photo] } })
    expect(names).toContain('mine')
    expect(names).toContain('photo')
  })
})
