import { describe, it, expect, vi, afterEach } from 'vitest'
import { addDays, addMonths, clampIso, dayKey, daysInMonth, formatDayLong, formatShort, formatSpoken, localToday, parseIso, toIso, weekdayOf, weeksOf } from '../calendar-dates'

afterEach(() => { vi.useRealTimers() })

it('reads and writes the same date', () => {
  for (const iso of ['2026-01-01', '2026-12-31', '2028-02-29']) expect(toIso(parseIso(iso))).toBe(iso)
  expect(parseIso('2026-12-22T00:00:00.000Z')).toEqual({ y: 2026, m: 11, d: 22 })
  expect(dayKey('2026-12-22T23:59:59.000Z')).toBe('2026-12-22')
})

it('localToday is the day on their own clock, right up to midnight', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 22, 23, 59)); expect(localToday()).toBe('2026-12-22')
  vi.setSystemTime(new Date(2026, 11, 23, 0, 0));   expect(localToday()).toBe('2026-12-23')
})

it('daysInMonth knows leap years', () => {
  expect([daysInMonth(2026, 1), daysInMonth(2028, 1), daysInMonth(2100, 1), daysInMonth(2000, 1), daysInMonth(2026, 11)]).toEqual([28, 29, 28, 29, 31])
})

describe('addDays and addMonths', () => {
  it.each([
    ['2026-12-31', 1, '2027-01-01'], ['2027-01-01', -1, '2026-12-31'], ['2028-02-28', 1, '2028-02-29'],
    ['2026-02-28', 1, '2026-03-01'], ['2026-03-29', 1, '2026-03-30'], ['2026-06-15', 0, '2026-06-15'], ['2026-01-01', 365, '2027-01-01'],
  ])('%s %+d days is %s', (iso, n, result) => { expect(addDays(iso, n)).toBe(result) })
  it.each([
    ['2026-01-31', 1, '2026-02-28'], ['2028-01-31', 1, '2028-02-29'], ['2026-03-31', -1, '2026-02-28'],
    ['2026-12-15', 1, '2027-01-15'], ['2026-01-15', -1, '2025-12-15'], ['2026-05-31', 14, '2027-07-31'],
  ])('%s %+d months is %s', (iso, n, result) => { expect(addMonths(iso, n)).toBe(result) })
})

it('clampIso keeps a date inside the limits, either of which may be missing', () => {
  expect(clampIso('2026-01-01', '2026-02-01')).toBe('2026-02-01')
  expect(clampIso('2026-03-01', '2026-02-01', '2026-02-15')).toBe('2026-02-15')
  expect(clampIso('2026-02-10', '2026-02-01', '2026-02-15')).toBe('2026-02-10')
  expect(clampIso('2026-02-10')).toBe('2026-02-10')
})

it('writes dates out in words', () => {
  expect(formatShort('2026-12-08')).toBe('8 Dec 2026')
  expect(formatDayLong('2026-12-08')).toBe('Tuesday, 8 December')
  expect(formatSpoken('2026-12-08T00:00:00.000Z')).toBe('8 December 2026')
  expect(weekdayOf('2026-12-27')).toBe(0)
})

describe('weeksOf', () => {
  it('lays a month out in full Sunday-first weeks', () => {
    const weeks = weeksOf('2026-12-22')
    expect(weeks[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(weeks.at(-1)).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null])
  })
  it('holds every day once, each under its own weekday, for four years', () => {
    for (let i = 0; i < 48; i++) {
      const first = addMonths('2026-01-01', i), { y, m } = parseIso(first), weeks = weeksOf(first)
      expect(weeks.flat().filter(Boolean)).toHaveLength(daysInMonth(y, m))
      for (const week of weeks) { expect(week).toHaveLength(7); week.forEach((d, col) => { if (d) expect(weekdayOf(d)).toBe(col) }) }
    }
  })
  it('a month that fits exactly has no empty row', () => { expect(weeksOf('2026-02-01')).toHaveLength(4) })
})
