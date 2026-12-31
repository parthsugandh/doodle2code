const DAY = 86_400_000

/** When something was, the way you would say it: "today at 1:38 PM". */
export function momentOf(time: string, now = new Date()): { day: string; clock: string } {
  const date = new Date(time)
  const midnight = (one: Date) => new Date(one.getFullYear(), one.getMonth(), one.getDate()).getTime()
  const days = Math.round((midnight(now) - midnight(date)) / DAY) // a day can last 23 or 25 hours
  const clock = date.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })
  if (days <= 0) return { day: 'Today', clock }
  if (days === 1) return { day: 'Yesterday', clock }
  const day = days < 7 ? date.toLocaleDateString('en', { weekday: 'long' }) : date.toLocaleDateString('en', { day: 'numeric', month: 'long' })
  return { day, clock }
}
