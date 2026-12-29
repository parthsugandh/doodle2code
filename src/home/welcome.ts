import { takeWelcome } from '../account/welcome'
import { swallowInto } from '../mosaic/curtain'
import { still } from './scene'
import { COLOR, MARK, SHAPES } from './shapes'

const STAYS = 9000 // ms

/** Right after logging in, a small window welcomes you. It leaves by itself, but not while you are on it. */
export function showWelcome() {
  const welcome = takeWelcome()
  if (!welcome) return
  const { name, isNew } = welcome
  const tile = (back: string, front: string, shape: keyof typeof SHAPES) =>
    `<i style="background:${back}"><svg viewBox="0 0 100 100"><path fill="${front}" d="${SHAPES[shape]}"/></svg></i>`
  const card = document.createElement('section')
  card.id = 'welcome'
  card.setAttribute('aria-labelledby', 'welcome-title')
  card.innerHTML =
    `<div class="welcome-tiles" aria-hidden="true"><i class="welcome-mark">${MARK}</i>` +
    `${tile(COLOR.sun, COLOR.rose, 'flower')}${tile(COLOR.mint, COLOR.ink, 'star')}${tile(COLOR.sky, COLOR.blue, 'arch')}</div>` +
    '<div class="welcome-words"><h2 id="welcome-title" role="status"></h2><p></p><a class="cta" href="/draw/">Start drawing</a></div>' +
    '<button type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>'
  const who = name && `, ${name}`
  // As text, because a name can hold anything.
  card.querySelector('p')!.textContent = isNew
    ? 'You’re logged in. Draw something, and it becomes your website.'
    : 'You’re logged in, and your websites are where you left them.'
  document.body.append(card)
  // Said aloud only when the words arrive after the window itself.
  card.querySelector('h2')!.textContent = isNew ? `Welcome to Doodle2Code${who}` : `Welcome back${who}`
  swallowInto(card.querySelector('a')!)

  let timer = 0
  const wait = () => {
    clearTimeout(timer)
    timer = setTimeout(leave, STAYS)
  }
  const stay = () => clearTimeout(timer)
  function leave() {
    if (card.matches(':hover, :focus-within')) return wait()
    void close()
  }
  async function close() {
    stay()
    document.removeEventListener('keydown', onKey)
    if (!still) {
      const down = [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(24px) scale(.96)' }]
      await card.animate(down, { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {})
    }
    card.remove()
  }
  const onKey = (event: KeyboardEvent) => event.key === 'Escape' && void close()
  document.addEventListener('keydown', onKey)
  card.querySelector('button')!.addEventListener('click', () => void close())
  wait()
}
