import '@fontsource-variable/host-grotesk/wght.css'
import '@fontsource/caveat/600.css'
import { wasLoggedIn } from '../account/loggedIn'
import { moveBar } from '../bar/bar'
import { revealHome, swallowInto } from '../mosaic/curtain'
import { GUEST_PAGE } from '../studio/guest'
import { playOpening } from './opening'
import { setUpGuideMotion } from './guideMotion'
import { setUpHeaderMotion } from './headerMotion'
import { setUpPhoneMenu } from './phoneMenu'
import { warmUpDrawing, warmUpOnTheWay } from './warmUp'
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
  moveBar()
  if (more) wake()
}

function layout() {
  for (const scene of scenes) scene.layout?.()
  layOutIdeas()
  wake()
}

setUpTools()
setUpPhoneMenu()
setUpHeaderMotion()
setUpGuideMotion()
setUpPause(find('#pause'), wake)
showRisingWords()
// Everyone else logs in first, and that page is not blue.
if (wasLoggedIn()) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href^="/draw/"]')) swallowInto(link)
  warmUpDrawing()
} else {
  // A visitor can try it right away as a guest, when nothing is saved. Try it now means just that.
  const tryNow = document.querySelector<HTMLAnchorElement>('#guide a.cta[href="/draw/"]')
  if (tryNow) tryNow.href = GUEST_PAGE
  for (const link of document.querySelectorAll<HTMLAnchorElement>(`a[href="${GUEST_PAGE}"]`)) swallowInto(link)
}
warmUpOnTheWay()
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
  .then(() => Promise.all([revealHome(document.querySelector('.top a[href="/"]')), playOpening(logoTile)]))
  .then(() => {
    startMosaic()
    wake()
    showWelcome()
  })
