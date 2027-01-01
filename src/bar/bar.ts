import { wayDown } from '../page/wayDown'

const isDown = wayDown()

/** The bar at the top gets smaller once you read on, and makes room while you scroll down. */
export function moveBar() {
  const bar = document.querySelector('.top')!
  bar.classList.toggle('small', scrollY > innerHeight * 0.5)
  bar.classList.toggle('away', isDown(scrollY, document.documentElement.scrollHeight - innerHeight))
}
