const DAY = 86_400_000

/** When something was, the way you would say it: "Today, 1:38 PM". */
export function momentOf(time: string, now = new Date()): string {
  const date = new Date(time)
  const midnight = (one: Date) => new Date(one.getFullYear(), one.getMonth(), one.getDate()).getTime()
  const days = Math.round((midnight(now) - midnight(date)) / DAY) // a day can last 23 or 25 hours
  const how: Intl.DateTimeFormatOptions = days < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' }
  const day = days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : date.toLocaleDateString('en', how)
  return `${day}, ${date.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}`
}
