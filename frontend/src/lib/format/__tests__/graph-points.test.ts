import { describe, it, expect } from 'vitest'
import type { CheckInRecord } from '@/src/types/checkin'
import { toGraphPoints, trendCopy } from '../graph-points'
import { addDays } from '../calendar-dates'

/** `n` days in a row from `start`, oldest first. */
const days = (n: number, start = '2026-01-01', mood = (i: number) => (i % 6) + 1) => Array.from({ length: n }, (_, i) =>
  ({ date: `${addDays(start, i)}T00:00:00.000Z`, moodScore: mood(i), energyScore: 3, cyclePhase: i ? null : 'LUTEAL' }) as CheckInRecord)

describe('toGraphPoints', () => {
  it('draws one dot a day while they fit', () => {
    for (const range of ['week', 'month', '3months', 'all'] as const) expect(toGraphPoints(days(45), range)).toHaveLength(45)
    expect(toGraphPoints(days(1), 'week')).toEqual([{ date: '2026-01-01T00:00:00.000Z', moodScore: 1, energyScore: 3, cyclePhase: 'LUTEAL' }])
  })
  it('nothing logged draws nothing', () => { expect(toGraphPoints([], 'all')).toEqual([]) })

  it('three months become weekly averages', () => {
    const points = toGraphPoints(days(90, '2026-01-01', () => 4), '3months')
    expect(points.length).toBeGreaterThanOrEqual(13)
    expect(points.length).toBeLessThanOrEqual(14)
    expect(points.every(p => p.moodScore === 4)).toBe(true)
  })
  it('a year becomes monthly averages, labelled with the last day of each', () => {
    const points = toGraphPoints(days(365), 'all')
    expect(points).toHaveLength(12)
    expect(points[1].date.slice(0, 10)).toBe('2026-02-28')
  })
  it('the same month of two years is not mixed together', () => {
    const points = toGraphPoints([...days(31, '2026-01-01', () => 1), ...days(31, '2027-01-01', () => 6)], 'all')
    expect(points.map(p => p.moodScore)).toEqual([1, 6])
  })
  it('an average claims no cycle phase, since it can span several', () => {
    expect(toGraphPoints(days(90), '3months').some(p => p.cyclePhase)).toBe(false)
  })
})

describe('trendCopy', () => {
  it.each([
    ['too few days',        [1, 5],                /first few days/],
    ['a lift at the end',   [1, 1, 1, 1, 4, 4, 4], /lifting/],
    ['a dip at the end',    [4, 4, 4, 4, 1, 1, 1], /heavier patch/],
    ['an even stretch',     [3, 3, 4, 3, 3, 3],    /Mostly steady/],
  ])('%s', (_name, moods, words) => { expect(trendCopy(moods)).toMatch(words) })
})
