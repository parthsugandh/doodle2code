import { describe, expect, it } from 'vitest'
import { drawnLogo, lookAt } from './ownLogo'
import { picturesIn, SAMPLE_SITE } from './site'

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
  it('is a picture around everything you drew', async () => {
    const line = { path: 'M10,20 L40,50 Z', points: [[10, 20, 0.5], [40, 50, 0.5]] as [number, number, number][], color: '#122ef1' }
    const text = await drawnLogo([line]).text()
    expect(text).toContain('viewBox="3 13 44 44"')
    expect(text).toContain('fill="#122ef1" d="M10,20 L40,50 Z"')
  })
  it('goes along with the pictures of the website', () => {
    expect(picturesIn({ ...SAMPLE_SITE, logo: { file: 'mine', width: 10, height: 10 } })).toContain('mine')
  })
})
