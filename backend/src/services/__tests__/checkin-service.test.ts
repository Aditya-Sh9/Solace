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
