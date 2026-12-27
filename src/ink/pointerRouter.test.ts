import { describe, expect, it } from 'vitest'
import { createPointerRouter } from './pointerRouter'

const pen = (y = 0) => ({ id: 1, type: 'pen', y })
const finger = (y = 0) => ({ id: 2, type: 'touch', y })
const mouse = (y = 0) => ({ id: 3, type: 'mouse', y })

const draw = { do: 'draw' }
const finish = { do: 'finish' }
const ignore = { do: 'ignore' }

describe('pointer router', () => {
  it('lets the Pencil draw', () => {
    const router = createPointerRouter()
    expect(router.down(pen())).toEqual(draw)
    expect(router.move(pen(5))).toEqual(draw)
    expect(router.up(pen(5))).toEqual(finish)
  })

  it('ignores a hovering Pencil', () => {
    const router = createPointerRouter()
    expect(router.move(pen(5))).toEqual(ignore)
    router.down(pen())
    router.up(pen())
    expect(router.move(pen(5))).toEqual(ignore)
  })

  it('ignores the mouse', () => {
    const router = createPointerRouter()
    expect(router.down(mouse())).toEqual(ignore)
    expect(router.move(mouse(50))).toEqual(ignore)
    expect(router.up(mouse(50))).toEqual(ignore)
  })

  it('scrolls with a finger, following it', () => {
    const router = createPointerRouter()
    expect(router.down(finger(300))).toEqual(ignore)
    expect(router.move(finger(280))).toEqual({ do: 'scroll', by: 20 })
    expect(router.move(finger(285))).toEqual({ do: 'scroll', by: -5 })
    expect(router.up(finger(285))).toEqual(ignore)
    expect(router.move(finger(200))).toEqual(ignore)
  })

  it('keeps the page still when a resting touch jitters', () => {
    const router = createPointerRouter()
    router.down(finger(300))
    expect(router.move(finger(303))).toEqual(ignore)
    expect(router.move(finger(298))).toEqual(ignore)
  })

  it('stops a palm that landed before the Pencil, even after the stroke', () => {
    const router = createPointerRouter()
    router.down(finger(300))
    router.move(finger(280))
    router.down(pen())
    expect(router.move(finger(200))).toEqual(ignore)
    router.up(pen())
    expect(router.move(finger(100))).toEqual(ignore)
  })

  it('ignores a palm that lands during a stroke until it is lifted', () => {
    const router = createPointerRouter()
    router.down(pen())
    router.down(finger(300))
    expect(router.move(finger(200))).toEqual(ignore)
    router.up(pen())
    expect(router.move(finger(100))).toEqual(ignore)
    router.up(finger(100))
    router.down(finger(300))
    expect(router.move(finger(280))).toEqual({ do: 'scroll', by: 20 })
  })

  it('still draws if the end of the last stroke never arrived', () => {
    const router = createPointerRouter()
    router.down(pen())
    expect(router.down({ ...pen(), id: 9 })).toEqual(draw)
    expect(router.move({ ...pen(), id: 9 })).toEqual(draw)
  })
})
