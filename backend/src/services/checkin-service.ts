// Pure functions for check-in domain logic — no Express coupling

const MS_PER_DAY = 86_400_000

export function getTodayUTC(): Date {
  const now = new Date()
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
}

/**
 * The person's own calendar day. The browser sends it as X-Local-Date, because "today" in UTC is
 * still yesterday for the first 5.5 hours of a day in India, and check-ins landed on the wrong date.
 * Every timezone is within one day of UTC, so anything further off (or malformed) falls back to UTC.
 */
export function resolveToday(localDate: string | undefined): Date {
  const utcToday = getTodayUTC()
  if (!localDate || !/^\d{4}-\d{2}-\d{2}$/.test(localDate)) return utcToday
  const day = new Date(`${localDate}T00:00:00Z`)
  // The round trip rejects dates that roll over, like 2026-02-31.
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== localDate) return utcToday
  return Math.abs(day.getTime() - utcToday.getTime()) <= MS_PER_DAY ? day : utcToday
}

/**
 * Count consecutive days ending at today or yesterday.
 * One-day grace period: if today has no entry yet, streak counts from yesterday.
 */
export function calculateStreak(checkInDates: Date[], today: Date = getTodayUTC()): number {
  if (checkInDates.length === 0) return 0

  const normalized = checkInDates
    .map(d => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())))
    .sort((a, b) => b.getTime() - a.getTime())

  const yesterday = new Date(today.getTime() - MS_PER_DAY)

  const mostRecent = normalized[0]
  // An entry can be dated "tomorrow" by someone who has since flown west. That is still a live streak.
  if (mostRecent.getTime() < yesterday.getTime()) return 0

  let streak  = 1
  let current = mostRecent

  for (let i = 1; i < normalized.length; i++) {
    const expectedPrev = new Date(current.getTime() - MS_PER_DAY)
    if (normalized[i].getTime() === expectedPrev.getTime()) {
      streak++
      current = normalized[i]
    } else {
      break
    }
  }

  return streak
}

export interface WeeklyStats {
  avgMood:    number | null
  avgEnergy:  number | null
  avgSleep:   number | null
  daysLogged: number
}

interface CheckInSnapshot {
  date:        Date
  moodScore:   number
  energyScore: number
  sleepHours:  number | null
}

export function computeWeeklyStats(checkIns: CheckInSnapshot[], today: Date = getTodayUTC()): WeeklyStats {
  const sevenAgo   = new Date(today.getTime() - 7 * MS_PER_DAY)

  const recent = checkIns.filter(c => {
    const d = new Date(Date.UTC(c.date.getUTCFullYear(), c.date.getUTCMonth(), c.date.getUTCDate()))
    return d.getTime() > sevenAgo.getTime()
  })

  if (recent.length === 0) return { avgMood: null, avgEnergy: null, avgSleep: null, daysLogged: 0 }

  const avgMood   = recent.reduce((s, c) => s + c.moodScore,   0) / recent.length
  const avgEnergy = recent.reduce((s, c) => s + c.energyScore, 0) / recent.length

  const withSleep = recent.filter(c => c.sleepHours !== null)
  const avgSleep  = withSleep.length > 0
    ? withSleep.reduce((s, c) => s + c.sleepHours!, 0) / withSleep.length
    : null

  const round1 = (n: number) => Math.round(n * 10) / 10

  return {
    avgMood:    round1(avgMood),
    avgEnergy:  round1(avgEnergy),
    avgSleep:   avgSleep !== null ? round1(avgSleep) : null,
    daysLogged: recent.length,
  }
}
