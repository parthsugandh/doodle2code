/** On a phone, the links that do not fit in the bar open under it. Any tap elsewhere, Escape or scrolling closes them. */
export function setUpPhoneMenu() {
  const button = document.querySelector<HTMLButtonElement>('.phone-menu')
  const links = document.querySelector<HTMLElement>('#phone-links')
  if (!button || !links) return
  const show = (open: boolean) => {
    links.hidden = !open
    button.setAttribute('aria-expanded', String(open))
  }
  let openedAt = 0
  button.addEventListener('click', () => {
    show(Boolean(links.hidden))
    openedAt = scrollY
  })
  links.addEventListener('click', (event) => (event.target as Element).closest('a') && show(false))
  document.addEventListener('click', (event) => {
    if (!links.hidden && !(event.target as Element).closest('.phone-menu, #phone-links')) show(false)
  })
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !links.hidden) {
      show(false)
      button.focus()
    }
  })
  addEventListener('scroll', () => !links.hidden && Math.abs(scrollY - openedAt) > 80 && show(false), { passive: true })
  // A wider screen has room for them in the bar.
  matchMedia('(min-width: 641px)').addEventListener('change', () => show(false))
}
