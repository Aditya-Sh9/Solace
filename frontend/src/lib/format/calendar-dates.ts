// Calendar date maths on plain "YYYY-MM-DD" strings, all in UTC.
// Hardcoded names + UTC only, so server and browser always agree (coding-rules "Date Formatting").

export const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

export const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const

export interface YMD { y: number; m: number; d: number } // m is 0-based, like Date

const pad = (n: number) => String(n).padStart(2, '0')

export function toIso({ y, m, d }: YMD): string {
  return `${y}-${pad(m + 1)}-${pad(d)}`
}

/** Accepts "YYYY-MM-DD" or a full ISO datetime (API rows); only the date part is read. */
export function parseIso(iso: string): YMD {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return { y, m: m - 1, d }
}

export function dayKey(iso: string): string {
  return iso.slice(0, 10)
}

/** Today where the person is, not in UTC. Browser only: the server's clock is somewhere else. */
export function localToday(): string {
  const now = new Date()
  return toIso({ y: now.getFullYear(), m: now.getMonth(), d: now.getDate() })
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
}

/** 0 = Sunday. */
export function weekdayOf(iso: string): number {
  const { y, m, d } = parseIso(iso)
  return new Date(Date.UTC(y, m, d)).getUTCDay()
}

export function addDays(iso: string, n: number): string {
  const { y, m, d } = parseIso(iso)
  const next = new Date(Date.UTC(y, m, d + n))
  return toIso({ y: next.getUTCFullYear(), m: next.getUTCMonth(), d: next.getUTCDate() })
}

/** Same day-of-month `n` months on, clamped to the target month's length. */
export function addMonths(iso: string, n: number): string {
  const { y, m, d } = parseIso(iso)
  const target = new Date(Date.UTC(y, m + n, 1))
  const ty = target.getUTCFullYear()
  const tm = target.getUTCMonth()
  return toIso({ y: ty, m: tm, d: Math.min(d, daysInMonth(ty, tm)) })
}

export function clampIso(iso: string, min?: string, max?: string): string {
  if (min && iso < min) return min
  if (max && iso > max) return max
  return iso
}

/** "8 Dec 2026" */
export function formatShort(iso: string): string {
  const { y, m, d } = parseIso(iso)
  return `${d} ${MONTHS_SHORT[m]} ${y}`
}

/** "Tuesday, 8 December" — the year is dropped, a day card already sits in a clear context. */
export function formatDayLong(iso: string): string {
  const { m, d } = parseIso(iso)
  return `${WEEKDAYS_LONG[weekdayOf(iso)]}, ${d} ${MONTHS_LONG[m]}`
}

/** "8 December 2026" — for screen readers. */
export function formatSpoken(iso: string): string {
  const { y, m, d } = parseIso(iso)
  return `${d} ${MONTHS_LONG[m]} ${y}`
}

/** The month around `focus` as Sunday-first weeks; days outside the month are null. */
export function weeksOf(focus: string): (string | null)[][] {
  const { y, m } = parseIso(focus)
  const first = toIso({ y, m, d: 1 })
  const lead = weekdayOf(first)
  const cells: (string | null)[] = Array.from({ length: lead }, () => null)
  for (let d = 1; d <= daysInMonth(y, m); d++) cells.push(toIso({ y, m, d }))
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}
