import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { resolveToday, calculateStreak, computeWeeklyStats } from '../checkin-service'

const iso = (d: Date) => d.toISOString().slice(0, 10)
const day = (s: string) => new Date(`${s}T00:00:00Z`)

describe('resolveToday', () => {
  // 01:30 on the 23rd in India is still 20:00 on the 22nd in UTC.
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-22T20:00:00Z')) })
  afterEach(() => { vi.useRealTimers() })

  it("uses the person's own day", () => {
    expect(iso(resolveToday('2026-12-23'))).toBe('2026-12-23')
    expect(iso(resolveToday('2026-12-21'))).toBe('2026-12-21')
  })

  it('falls back to UTC when missing, malformed, impossible or too far away', () => {
    for (const bad of [undefined, '', 'today', '2026-12-24', '2026-12-20', '2026-02-31', '2026-13-01', '2026-12-23T00:00']) {
      expect(iso(resolveToday(bad))).toBe('2026-12-22')
    }
  })

  it('streak and weekly stats follow that day', () => {
    const dates = ['2026-12-23', '2026-12-22', '2026-12-21'].map(day)
    expect(calculateStreak(dates, day('2026-12-23'))).toBe(3)
    const row = { date: day('2026-12-16'), moodScore: 4, energyScore: 4, sleepHours: null }
    expect(computeWeeklyStats([row], day('2026-12-22')).daysLogged).toBe(1)
    expect(computeWeeklyStats([row], day('2026-12-23')).daysLogged).toBe(0)
  })
})

describe('calculateStreak', () => {
  const streak = (dates: string[], today = '2026-12-22') => calculateStreak(dates.map(day), day(today))

  it('is 0 with nothing logged', () => { expect(streak([])).toBe(0) })
  it('has a day of grace: not having logged yet today keeps it', () => { expect(streak(['2026-12-21', '2026-12-20'])).toBe(2) })
  it('ends after a whole missed day', () => { expect(streak(['2026-12-20', '2026-12-19'])).toBe(0) })
  it('stops at the first gap', () => { expect(streak(['2026-12-22', '2026-12-21', '2026-12-19', '2026-12-18'])).toBe(2) })
  it('does not care about order', () => { expect(streak(['2026-12-20', '2026-12-22', '2026-12-21'])).toBe(3) })
  it('runs across months, years and leap days', () => {
    expect(streak(['2027-01-01', '2026-12-31', '2026-12-30'], '2027-01-01')).toBe(3)
    expect(streak(['2028-03-01', '2028-02-29', '2028-02-28'], '2028-03-01')).toBe(3)
  })
  // Someone logs on the 23rd in Delhi and lands in New York, where it is still the 22nd.
  it('flying west does not wipe it', () => { expect(streak(['2026-12-23', '2026-12-22', '2026-12-21'])).toBe(3) })
})

describe('computeWeeklyStats', () => {
  const row = (iso: string, o = {}) => ({ date: day(iso), moodScore: 4, energyScore: 2, sleepHours: null as number | null, ...o })
  const stats = (rows: ReturnType<typeof row>[]) => computeWeeklyStats(rows, day('2026-12-22'))

  it('is empty, not zero, with nothing logged', () => {
    expect(stats([])).toEqual({ avgMood: null, avgEnergy: null, avgSleep: null, daysLogged: 0 })
  })
  it('averages to one decimal', () => {
    expect(stats([row('2026-12-22', { moodScore: 5 }), row('2026-12-21'), row('2026-12-20')])).toMatchObject({ avgMood: 4.3, avgEnergy: 2, daysLogged: 3 })
  })
  it('averages sleep over the nights that were logged, counting a sleepless one', () => {
    expect(stats([row('2026-12-22', { sleepHours: 8 }), row('2026-12-21', { sleepHours: 0 }), row('2026-12-20')]).avgSleep).toBe(4)
    expect(stats([row('2026-12-22')]).avgSleep).toBeNull()
  })
})
