/** Goes by the layout, not by what is on screen, because the page may still be sliding in. */
export function showPart(id: string, behavior: ScrollBehavior) {
  const part = document.getElementById(id)
  const sheet = part?.offsetParent
  if (!part || !(sheet instanceof HTMLElement)) return
  const zoom = (sheet.parentElement?.clientWidth ?? sheet.offsetWidth) / sheet.offsetWidth
  sheet.closest('.page-scroll')?.scrollTo({ top: part.offsetTop * zoom, behavior })
}
