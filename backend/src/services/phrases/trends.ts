import type { TrendKind } from './topics'

export interface Trend { kind: TrendKind; direction: 'up' | 'down'; facts: Record<string, string> }

interface DatedCheckIn {
  date:            Date
  sleepHours:      number | null
  waterGlasses:    number | null
  sunlightMinutes: number | null
  stressLevel:     number | null
}

const MS_PER_DAY = 86_400_000
const MIN_DAYS   = 4 // logged in each week, or the comparison means nothing

export const oneDecimal = (n: number) => String(Math.round(n * 10) / 10)

const MEASURES: { kind: TrendKind; read: (c: DatedCheckIn) => number | null; enough: number; show: ((n: number) => string) | null }[] = [
  { kind: 'SLEEP',    read: c => c.sleepHours,      enough: 0.75, show: oneDecimal },
  { kind: 'WATER',    read: c => c.waterGlasses,    enough: 1.5,  show: n => String(Math.round(n)) },
  { kind: 'DAYLIGHT', read: c => c.sunlightMinutes, enough: 15,   show: n => String(Math.round(n / 5) * 5) },
  { kind: 'STRESS',   read: c => c.stressLevel,     enough: 0.75, show: null }, // never shown as a score
]

/** This week against the one before, for whatever moved enough to be worth a sentence. */
export function findTrends(checkIns: DatedCheckIn[], today: Date): Trend[] {
  const week = (weeksAgo: number) => checkIns.filter(c => {
    const daysAgo = Math.round((today.getTime() - c.date.getTime()) / MS_PER_DAY)
    return daysAgo >= weeksAgo * 7 && daysAgo < (weeksAgo + 1) * 7
  })
  const [current, previous] = [week(0), week(1)]

  return MEASURES.flatMap(({ kind, read, enough, show }) => {
    const average = (rows: DatedCheckIn[]) => {
      const values = rows.map(read).filter((v): v is number => v !== null)
      return values.length >= MIN_DAYS ? values.reduce((a, b) => a + b, 0) / values.length : null
    }
    const now = average(current), before = average(previous)
    if (now === null || before === null || Math.abs(now - before) < enough) return []
    return [{
      kind,
      direction: now > before ? 'up' as const : 'down' as const,
      facts:     show ? { now: show(now), before: show(before) } : {} as Record<string, string>,
    }]
  })
}
