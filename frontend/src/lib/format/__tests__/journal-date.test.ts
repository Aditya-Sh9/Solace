import { describe, it, expect, vi, afterEach } from 'vitest'
import { entryISODate, formatLongDate, formatShortDate, formatStampDate, formatTime, todayISODate } from '../journal-date'

const here = (h: number, m: number) => new Date(2026, 4, 23, h, m).toISOString() // a time on this machine's own clock
afterEach(() => { vi.useRealTimers() })

it("a page's date is read as a day, so no time zone can shift it", () => {
  const stored = '2026-05-23T00:00:00.000Z'
  expect(formatLongDate(stored)).toBe('Saturday, May 23')
  expect(formatShortDate(stored)).toBe('Sat · May 23')
  expect(entryISODate(stored)).toBe('2026-05-23')
})

it.each([[0, 5, '12:05 am'], [9, 42, '9:42 am'], [12, 0, '12:00 pm'], [13, 1, '1:01 pm'], [23, 59, '11:59 pm']])('%i:%i reads %s', (h, m, text) => {
  expect(formatTime(here(h, m))).toBe(text)
})

it('the edited note uses their own clock', () => { expect(formatStampDate(here(0, 1))).toBe('May 23') })

describe('todayISODate', () => {
  it('is their own calendar day, padded', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 5, 0, 1)); expect(todayISODate()).toBe('2026-01-05')
    vi.setSystemTime(new Date(2026, 0, 5, 23, 59)); expect(todayISODate()).toBe('2026-01-05')
  })
})
