import '@fontsource-variable/host-grotesk/wght.css'
import '@fontsource/caveat/600.css'
import { swallowInto } from '../mosaic/curtain'
import { wayDown } from '../page/wayDown'
import { playOpening } from './opening'
import { find, setUpPause, type Scene } from './scene'
import { showRisingWords } from './risingWords'
import { app } from './scenes/app'
import { buttons } from './scenes/buttons'
import { cards } from './scenes/cards'
import { finale } from './scenes/finale'
import { layOutIdeas } from './scenes/ideas'
import { logoTile, mosaic, startMosaic } from './scenes/mosaic'
import { pile } from './scenes/pile'
import { plan } from './scenes/plan'
import { scribble } from './scenes/scribble'
import { setUpTools } from './scenes/tools'
import { why } from './scenes/why'
import { showWelcome } from './welcome'

const scenes: Scene[] = [mosaic, why, buttons, scribble, app, cards, plan, pile, finale]
const NEAR = 100 // pixels outside the screen
const isDown = wayDown()

// One clock moves everything, and it rests when nothing needs to move.
let asked = false
function wake() {
  if (asked) return
  asked = true
  requestAnimationFrame(tick)
}

function tick(now: number) {
  asked = false
  let more = false
  for (const scene of scenes) {
    const { top, bottom } = scene.root.getBoundingClientRect()
    if (bottom > -NEAR && top < innerHeight + NEAR && scene.draw(now)) more = true
  }
  const top = find('.top')
  top.classList.toggle('small', scrollY > innerHeight * 0.5)
  top.classList.toggle('away', isDown(scrollY, document.documentElement.scrollHeight - innerHeight))
  if (more) wake()
}

function layout() {
  for (const scene of scenes) scene.layout?.()
  layOutIdeas()
  wake()
}

setUpTools()
// One step of the guide is always open, because its picture has a place of its own.
for (const step of document.querySelectorAll<HTMLElement>('#guide summary')) {
  step.addEventListener('click', (event) => step.parentElement?.hasAttribute('open') && event.preventDefault())
}
setUpPause(find('#pause'), wake)
showRisingWords()
for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href="/draw/"]')) swallowInto(link)
layout()
addEventListener('scroll', wake, { passive: true })
document.addEventListener('visibilitychange', wake)
find('#pile').addEventListener('pointermove', wake)
find('#orbit').addEventListener('pointermove', wake)
new ResizeObserver(layout).observe(find('#tiles'))

// Wait for the fonts, so the tile the opening shrinks into is already in its place.
const fonts = Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 1200))])
void fonts
  .then(layout)
  .then(() => playOpening(logoTile))
  .then(() => {
    startMosaic()
    wake()
    showWelcome()
  })
