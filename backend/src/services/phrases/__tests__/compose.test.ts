import { describe, it, expect } from 'vitest'
import { composeInsights, topicsFor, withCovered } from '../compose'
import { findTrends, type Trend } from '../trends'
import { TOPICS } from '../topics'
import { STARTER } from '../starter'
import type { Flag, FlagId } from '../../rule-engine/types'
import type { MlPattern } from '../../ml-client/schema'
import type { Phrase } from '../check'

// Every blank gets a recognisable value.
const flag = (id: FlagId, facts?: Record<string, string>): Flag =>
  ({ id, evidence: [], confidence: 1, facts: facts ?? Object.fromEntries(Object.keys(TOPICS.get(id)!.slots).map(s => [s, '5'])) })
const pattern = (feature: string, direction: 'positive' | 'negative', target: 'mood' | 'energy' = 'mood') =>
  ({ feature, direction, target, strength: 0.6 }) as MlPattern
const compose = (flags: Flag[], o: { patterns?: MlPattern[]; trends?: Trend[]; library?: [string, Phrase[]][]; past?: Phrase[] } = {}) =>
  composeInsights({ flags, patterns: o.patterns ?? [], trends: o.trends ?? [], library: new Map(o.library), past: o.past ?? [] })
const line = (title: string, body = `${title} {short_nights} short nights`): Phrase => ({ title, body })

describe('composeInsights', () => {
  it("fills in the person's own numbers and leaves no blanks", () => {
    const [d] = compose([flag('SLEEP_DEBT', { short_nights: '4', avg_sleep: '5.5', sleep_days: '7' })])
    expect(d.body).toMatch(/\b4\b/)
    expect(d.body).toMatch(/5\.5/)
    expect(d.body).not.toMatch(/[{}]/)
  })

  it('prefers a Gemini line they have not seen, then a starter, then the one seen longest ago', () => {
    const library: [string, Phrase[]][] = [['SLEEP_DEBT', [line('One'), line('Two')]]]
    const f = [flag('SLEEP_DEBT')]
    expect(compose(f, { library, past: [line('One')] })[0]).toMatchObject({ title: 'Two', source: 'gemini' })
    expect(compose(f, { library, past: [line('One'), line('Two')] })[0].source).toBe('starter')
    const past = [line('Two'), ...STARTER.SLEEP_DEBT, line('One')]
    expect(compose(f, { library, past })[0].title).toBe('One')
  })

  it('joins two patterns that belong together', () => {
    const drafts = compose([flag('SLEEP_DEBT'), flag('SUSTAINED_STRESS')])
    expect(drafts).toHaveLength(1)
    expect(drafts[0].flags).toEqual(['SLEEP_DEBT', 'SUSTAINED_STRESS'])
  })

  it('keeps them apart when nobody has written that pair yet', () => {
    expect(compose([flag('SLEEP_DEBT'), flag('SEDENTARY')])).toHaveLength(2)
  })

  it('does not say the same thing twice', () => {
    const drafts = compose([flag('MAGNESIUM'), flag('SLEEP_DEBT'), flag('SUSTAINED_STRESS'), flag('VITAMIN_D'), flag('SEDENTARY')])
    expect(drafts.map(d => d.flags)).toEqual([['MAGNESIUM'], ['VITAMIN_D']])
    expect(withCovered(['MAGNESIUM'])).toEqual(new Set(['MAGNESIUM', 'SLEEP_DEBT', 'SUSTAINED_STRESS']))
  })

  it('never makes more than four cards', () => {
    expect(compose((['IRON', 'VITAMIN_D', 'MAGNESIUM', 'B12', 'VITAMIN_C', 'DEHYDRATION'] as FlagId[]).map(id => flag(id))).length).toBe(4)
  })

  it('adds one matching personal pattern, once', () => {
    const drafts = compose([flag('VITAMIN_D'), flag('DEHYDRATION')], { patterns: [pattern('sunlight_minutes', 'positive'), pattern('stress_level', 'negative')] })
    expect(drafts[0].body).toContain(STARTER['PATTERN:sunlight_minutes:mood'][0].body)
    expect(drafts[1].body).not.toMatch(/outdoors|stress/)
  })

  it('leaves out a pattern that would argue with the card', () => {
    const [d] = compose([flag('SLEEP_DEBT')], { patterns: [pattern('sleep_hours', 'negative')] })
    expect(d.body).not.toMatch(/longer sleep/)
  })

  it('adds a week-on-week change when there is no personal pattern', () => {
    const [d] = compose([flag('SLEEP_DEBT')], { trends: [{ kind: 'SLEEP', direction: 'down', facts: { now: '5', before: '7.2' } }] })
    expect(d.body).toContain('about 5 hours a night, down from 7.2')
  })

  it('loads only real topics', () => {
    const topics = topicsFor([flag('SLEEP_DEBT'), flag('DEHYDRATION')], [pattern('sleep_hours', 'positive'), pattern('constructor', 'positive')], [])
    expect(topics).toEqual(['SLEEP_DEBT', 'DEHYDRATION', 'SLEEP_DEBT+DEHYDRATION', 'PATTERN:sleep_hours:mood'])
    for (const t of topics) expect(TOPICS.has(t)).toBe(true)
  })
})

describe('findTrends', () => {
  const today = new Date('2026-12-22T00:00:00Z')
  const days = (sleep: (daysAgo: number) => number | null) => Array.from({ length: 14 }, (_, i) => ({
    date: new Date(today.getTime() - i * 86_400_000), sleepHours: sleep(i), waterGlasses: null, sunlightMinutes: null, stressLevel: null,
  }))
  it('compares this week with the one before', () => {
    expect(findTrends(days(i => (i < 7 ? 5 : 7.25)), today)).toEqual([{ kind: 'SLEEP', direction: 'down', facts: { now: '5', before: '7.3' } }])
  })
  it('stays quiet about small changes and thin weeks', () => {
    expect(findTrends(days(i => (i < 7 ? 6.5 : 7)), today)).toEqual([])
    expect(findTrends(days(i => (i < 7 ? 5 : i < 10 ? 8 : null)), today)).toEqual([])
  })
})
