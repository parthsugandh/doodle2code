// How things come into view while you scroll.
// The home page of Doodle2Code, the app, and every website you download use this same file.

const SMOOTH = 'cubic-bezier(0.16, 1, 0.3, 1)' // sets off fast and arrives softly
const SPRING = 'cubic-bezier(0.2, 1.25, 0.4, 1)' // goes a little too far and settles back
const BETWEEN = 70 // ms from one thing to the next
const FAINT = 0.14 // words that still have to light up

const far = (steps) => `calc(${steps} * var(--px, 1px))`
const there = { opacity: 1, transform: 'none' }
const WAYS = {
  up: [[{ opacity: 0, transform: `translateY(${far(56)})` }], SMOOTH, 850],
  side: [[{ opacity: 0, transform: `translateX(${far(-90)})` }], SMOOTH, 900],
  pop: [[{ opacity: 0, transform: 'scale(0.5)' }], SPRING, 800],
  flip: [[{ opacity: 0, transform: `perspective(${far(500)}) rotateX(-100deg)` }], SPRING, 900],
  // Falls, and bounces twice before it lies still.
  drop: [
    [
      { opacity: 0, transform: `translateY(${far(-460)}) rotate(-70deg)`, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
      { opacity: 1, offset: 0.12 },
      { transform: 'none', offset: 0.5, easing: 'ease-out' },
      { transform: `translateY(${far(-44)}) rotate(7deg)`, offset: 0.68, easing: 'ease-in' },
      { transform: 'none', offset: 0.84, easing: 'ease-out' },
      { transform: `translateY(${far(-9)})`, offset: 0.92, easing: 'ease-in' },
    ],
    'linear',
    1150,
  ],
}

/** Puts every word in an element of its own. `undo` puts the text back as it was. */
function splitWords(element) {
  const texts = []
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) texts.push(walker.currentNode)
  const words = []
  const pairs = texts.map((text) => {
    const split = document.createElement('span')
    for (const part of text.data.split(/(\s+)/)) {
      if (part.trim() === '') {
        split.append(part)
        continue
      }
      const word = document.createElement('span')
      word.textContent = part
      words.push(word)
      split.append(word)
    }
    text.replaceWith(split)
    return [split, text]
  })
  return { words, undo: () => pairs.forEach(([split, text]) => split.replaceWith(text)) }
}

/** Words come up from behind an edge, one after the other. Says whether that worked. */
export function rise(element, delay = 0) {
  const { height } = element.getBoundingClientRect()
  const { words, undo } = splitWords(element)
  const inner = words.map((word) => {
    const inside = document.createElement('span')
    inside.append(word.firstChild)
    word.append(inside)
    inside.style.cssText = 'display: inline-block; transform-origin: 0 100%'
    // Cuts off what is below the line. A hair narrower, so that a full line never breaks.
    word.style.cssText = 'display: inline-block; vertical-align: top; margin-right: -0.02px; clip-path: inset(-1em -1em -0.25em)'
    return inside
  })
  // Some letters take another width on their own. Then the lines would jump.
  if (words.length === 0 || Math.abs(element.getBoundingClientRect().height - height) > 1) {
    undo()
    return false
  }
  const step = Math.min(55, 700 / words.length)
  const moves = inner.map((word, i) =>
    word.animate([{ transform: 'translateY(135%) rotate(6deg)' }, { transform: 'none' }], {
      duration: 850,
      delay: delay + i * step,
      easing: SMOOTH,
      fill: 'backwards',
    }),
  )
  Promise.all(moves.map((move) => move.finished)).then(undo, undo)
  return true
}

/** Lines are drawn again, and then their color and words appear. */
function draw(element, delay) {
  const lines = element.querySelectorAll('.draws')
  if (lines.length === 0) return false
  for (const line of lines) {
    const from = { strokeDasharray: '1 2', strokeDashoffset: 1 }
    line.animate([from, { strokeDasharray: '1 2', strokeDashoffset: 0 }], {
      duration: 1100,
      delay,
      easing: 'cubic-bezier(0.6, 0, 0.2, 1)',
      fill: 'backwards',
    })
  }
  for (const part of element.querySelectorAll('.fill, .words')) {
    part.animate([{ opacity: 0 }, {}], { duration: 500, delay: delay + 800, fill: 'backwards' })
  }
  return true
}

/** One word after the other lights up. */
function glow(element, delay) {
  const { words, undo } = splitWords(element)
  const moves = words.map((word, i) =>
    word.animate([{ opacity: FAINT }, { opacity: 1 }], { duration: 400, delay: delay + i * 60, fill: 'backwards' }),
  )
  Promise.all(moves.map((move) => move.finished)).then(undo, undo)
}

/** Lets one thing arrive, in one of the ways. */
export function arrive(element, way, delay = 0) {
  element.dataset.arrived = ''
  if (way === 'light') return glow(element, delay)
  if (way === 'rise' && rise(element, delay)) return
  if (way === 'draw' && draw(element, delay)) return
  const [frames, easing, duration] = WAYS[way] ?? WAYS.up
  element.animate([...frames, there], { duration, delay, easing, fill: 'backwards' })
}

/** The shapes of a mosaic grow one ring after the other. Later a few change places, and so does one you tap. */
function wakeMosaic(art) {
  art.dataset.arrived = ''
  const bits = [...art.querySelectorAll('.bit')]
  const places = bits.map((bit) => bit.getBoundingClientRect())
  const size = Math.max(1, ...places.map((place) => place.width))
  const start = places[Math.floor(bits.length / 2)]
  bits.forEach((bit, i) => {
    const ring = Math.hypot(places[i].x - start.x, places[i].y - start.y) / size
    bit.animate([{ transform: 'scale(0)' }, { transform: 'none' }], {
      duration: 700,
      delay: ring * 95,
      easing: SPRING,
      fill: 'backwards',
    })
  })

  const tiles = bits.filter((bit) => bit.classList.contains('tile'))
  if (tiles.length < 2) return
  const change = (tile) => {
    const one = tile.querySelector('path')
    const shape = one.getAttribute('d')
    const others = tiles.map((each) => each.querySelector('path')).filter((path) => path.getAttribute('d') !== shape)
    const two = others[Math.floor(Math.random() * others.length)]
    if (!two) return
    one.setAttribute('d', two.getAttribute('d'))
    two.setAttribute('d', shape)
    for (const path of [one, two]) {
      path.parentNode.animate([{ transform: 'scale(0) rotate(-60deg)' }, { transform: 'none' }], { duration: 600, easing: SPRING })
    }
  }
  for (let n = 0; n < 3; n++) setTimeout(() => change(tiles[Math.floor(Math.random() * tiles.length)]), 2200 + n * 1100)
  art.addEventListener('click', (event) => {
    const tile = event.target.closest('.tile')
    if (tile) change(tile)
  })
}

/** Parts of a background that your scrolling draws. `done` goes from 0, when its slide comes up, to 1. */
const DRAWN = {
  // A thick line paints the whole slide, once there is enough of it to see.
  paint: (part, done) => (part.style.strokeDashoffset = 1 - Math.max(0, (done - 0.32) / 0.68)),
  // Scattered tiles fly to their place, the lowest ones last.
  gather: (part, done) => {
    const [x, y, turn, late] = part.dataset.from.split(' ').map(Number)
    const left = (1 - Math.min(1, Math.max(0, done * 1.5 - late * 0.5))) ** 2
    part.style.transform = left ? `translate(${x * left}px, ${y * left}px) rotate(${turn * left}deg)` : 'none'
  },
  // Little squares go away one after the other.
  pixel: (part, done) => (part.style.opacity = done < part.dataset.from ? 1 : 0),
  // Turns around a point far below it, for as long as you see it.
  wheel: (part, _, seen) => part.setAttribute('transform', `rotate(${(1 - seen) * 14} ${part.dataset.from})`),
  // A picture that lay on its back stands up.
  stand: (part, done) => {
    const left = 1 - done
    part.style.transform = left ? `perspective(1400px) translateY(${left * 12}%) rotateX(${left * 48}deg) scale(${1 - left * 0.14})` : 'none'
  },
}

/** Big words light up along with your scrolling, the flower turns, and some backgrounds are drawn. Gives the function that stops it. */
function followScroll(lights, flowers, drawn) {
  if (lights.length + flowers.length + drawn.length === 0) return () => {}
  const slides = new Map()
  for (const part of drawn) {
    const slide = part.closest('svg').parentElement
    slides.set(slide, [...(slides.get(slide) ?? []), part])
  }
  const was = new Map()
  const texts = lights.map((element) => ({ element, ...splitWords(element) }))
  let asked = 0
  const look = () => {
    asked = 0
    for (const flower of flowers) {
      const { top, height } = flower.getBoundingClientRect()
      if (top < innerHeight && top + height > 0) flower.style.transform = `rotate(${((innerHeight - top) / innerHeight) * 50 - 50}deg)`
    }
    for (const [slide, parts] of slides) {
      const { top, height } = slide.getBoundingClientRect()
      const seen = (innerHeight * 0.85 - top) / (innerHeight * 0.35 + height / 2) // 1 when it is in the middle
      const done = atEnd(slide) && top < innerHeight ? 1 : Math.min(1, Math.max(0, seen))
      const moves = parts.some((part) => part.dataset.scroll === 'wheel') && top < innerHeight && top + height > 0
      if (was.get(slide) === done && !moves) continue
      was.set(slide, done)
      for (const part of parts) DRAWN[part.dataset.scroll]?.(part, done, seen)
    }
    for (const text of [...texts]) {
      const { top, bottom } = text.element.getBoundingClientRect()
      const isEnd = atEnd(text.element)
      // It begins low on the screen, and is done when its middle is at 45% of it.
      const from = innerHeight * 0.85
      const until = innerHeight * 0.45 - (bottom - top) / 2
      const part = isEnd ? 1 : (from - top) / (from - until)
      text.words.forEach((word, i) => {
        const lit = part * (text.words.length + 4) - i
        word.style.opacity = Math.min(1, Math.max(FAINT, lit))
      })
      text.element.dataset.arrived = ''
      if (part < 1) continue
      text.undo()
      texts.splice(texts.indexOf(text), 1)
    }
  }
  const ask = () => {
    if (!asked) asked = requestAnimationFrame(look)
  }
  look()
  const listening = { capture: true, passive: true }
  addEventListener('scroll', ask, listening)
  addEventListener('resize', ask)
  return () => {
    removeEventListener('scroll', ask, listening)
    removeEventListener('resize', ask)
    cancelAnimationFrame(asked)
    for (const { undo } of texts) undo()
  }
}

/** What scrolls around this: a part of the app, or the whole page. */
function scrollerOf(element) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (parent !== document.body && /auto|scroll/.test(getComputedStyle(parent).overflowY)) return parent
  }
  return document.documentElement
}

const atEnd = (element) => {
  const { scrollTop, clientHeight, scrollHeight } = scrollerOf(element)
  return scrollTop + clientHeight >= scrollHeight - 2
}

/** Everything with data-arrives waits until you scroll to it. Gives the function that stops it. */
export function watchArrivals(root = document) {
  const waiting = [...root.querySelectorAll('[data-arrives]:not([data-arrived])')]
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const stop = followScroll(
    waiting.filter((element) => element.dataset.arrives === 'light'),
    [...root.querySelectorAll('.turns')],
    [...root.querySelectorAll('[data-scroll]')],
  )
  const observer = new IntersectionObserver(
    (entries) => {
      const seen = entries.filter(({ isIntersecting, intersectionRatio, boundingClientRect: box, target }) => {
        if (!isIntersecting) return false
        // Something that hangs off its slide is never seen whole.
        const edge = target.parentElement.getBoundingClientRect()
        const wide = Math.min(box.right, edge.right) - Math.max(box.left, edge.left)
        const tall = Math.min(box.bottom, edge.bottom) - Math.max(box.top, edge.top)
        // A tall card comes before the words at its top.
        return intersectionRatio >= (box.height > 240 ? 0.05 : 0.15) || wide * tall < box.width * box.height * 0.3
      })
      // The way you read: from top to bottom, and from left to right.
      const places = new Map(seen.map(({ target, boundingClientRect: { top, left } }) => [target, Math.round(top / 24) * 1e4 + left]))
      const inOrder = [...places.keys()].sort((a, b) => places.get(a) - places.get(b))
      inOrder.forEach((element, i) => {
        observer.unobserve(element)
        if (element.dataset.arrives === 'mosaic') wakeMosaic(element)
        else arrive(element, element.dataset.arrives, Math.min(i * BETWEEN, 700))
      })
    },
    { threshold: [0, 0.05, 0.15] },
  )
  for (const element of waiting) if (element.dataset.arrives !== 'light') observer.observe(element)
  return () => {
    observer.disconnect()
    stop()
  }
}
