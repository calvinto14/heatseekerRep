import { DateTime } from 'luxon'

/** ISO week (Mon–Sun) in America/New_York for the week containing `anchor`. */
export function mondaySundayISODateRangeNY(anchor: Date = new Date()): { mon: string; sun: string } {
  const ny = DateTime.fromJSDate(anchor, { zone: 'America/New_York' })
  const monday = ny.set({
    weekYear: ny.weekYear,
    weekNumber: ny.weekNumber,
    weekday: 1,
  })
  const sunday = monday.plus({ days: 6 })
  return { mon: monday.toISODate()!, sun: sunday.toISODate()! }
}

export function todayISODateNY(anchor: Date = new Date()): string {
  return DateTime.fromJSDate(anchor, { zone: 'America/New_York' }).toISODate()!
}

/** Expiration strings (YYYY-MM-DD) that fall in the current ISO week (NY). */
export function filterExpiriesInCurrentWeek(allSorted: string[], anchor: Date = new Date()): string[] {
  const { mon, sun } = mondaySundayISODateRangeNY(anchor)
  return allSorted.filter((d) => d >= mon && d <= sun)
}

/** If the week has no listed expiries, take the next `count` on/after today (NY). */
export function fallbackNextExpiries(allSorted: string[], count: number, anchor: Date = new Date()): string[] {
  const today = todayISODateNY(anchor)
  return allSorted.filter((d) => d >= today).slice(0, count)
}
