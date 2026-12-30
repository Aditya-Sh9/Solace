import { describe, it, expect } from 'vitest'
import { findTrends, oneDecimal } from '../trends'

const TODAY = new Date('2026-12-22T00:00:00Z')
const NONE  = { sleepHours: null, waterGlasses: null, sunlightMinutes: null, stressLevel: null }
/** `now` for the last seven days, `before` for the seven before that. */
const weeks = (now: object, before: object, daysLogged = 7) => [0, 7].flatMap((start, i) =>
  Array.from({ length: daysLogged }, (_, d) => ({ ...NONE, ...(i ? before : now), date: new Date(TODAY.getTime() - (start + d) * 864e5) })))
const trends = (now: object, before: object, days?: number) => findTrends(weeks(now, before, days), TODAY)

describe('findTrends', () => {
  it('says nothing when nothing was logged', () => { expect(findTrends([], TODAY)).toEqual([]) })

  it.each([
    ['sleep',    { sleepHours: 5.5 },      { sleepHours: 7 },        { kind: 'SLEEP',    direction: 'down', facts: { now: '5.5', before: '7' } }],
    ['water',    { waterGlasses: 8 },      { waterGlasses: 5 },      { kind: 'WATER',    direction: 'up',   facts: { now: '8',   before: '5' } }],
    ['daylight', { sunlightMinutes: 42 },  { sunlightMinutes: 11 },  { kind: 'DAYLIGHT', direction: 'up',   facts: { now: '40',  before: '10' } }],
    ['stress, without its score', { stressLevel: 4 }, { stressLevel: 2 }, { kind: 'STRESS', direction: 'up', facts: {} }],
  ])('notices a change in %s', (_name, now, before, trend) => { expect(trends(now, before)).toEqual([trend]) })

  it.each([
    ['sleep',    { sleepHours: 7 },       { sleepHours: 7.7 }],
    ['water',    { waterGlasses: 6 },     { waterGlasses: 5 }],
    ['daylight', { sunlightMinutes: 30 }, { sunlightMinutes: 44 }],
    ['stress',   { stressLevel: 3 },      { stressLevel: 3 }],
  ])('a small wobble in %s is not a trend', (_name, now, before) => { expect(trends(now, before)).toEqual([]) })

  it('needs four logged days in each week', () => {
    expect(trends({ sleepHours: 5 }, { sleepHours: 8 }, 3)).toEqual([])
    expect(trends({ sleepHours: 5 }, { sleepHours: 8 }, 4)).toHaveLength(1)
  })
  it('a day without an answer is not a zero', () => {
    const rows = weeks({ sleepHours: 8 }, { sleepHours: 8 }); rows[0].sleepHours = null as never; rows[1].sleepHours = null as never
    expect(findTrends(rows, TODAY)).toEqual([])
  })
  it('ignores anything older than two weeks', () => {
    const old = weeks({ sleepHours: 5 }, { sleepHours: 8 }).map(r => ({ ...r, date: new Date(r.date.getTime() - 14 * 864e5) }))
    expect(findTrends(old, TODAY)).toEqual([])
  })
})

it('oneDecimal drops a needless ".0"', () => { expect([5.55, 6, 6.04].map(oneDecimal)).toEqual(['5.6', '6', '6']) })
