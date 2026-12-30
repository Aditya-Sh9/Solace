import { describe, it, expect } from 'vitest'
import type { SymptomLogEntry } from '@/src/types/wellness'
import { MYTHS } from '../myths'
import { dayRangeLabel, PHASES, PHASE_BY_ID, untilCopy, type PhaseId } from '../phases'
import { dayList, symptomRows } from '../symptom-rows'

const log = (symptoms: string[], phase: PhaseId | null = null): SymptomLogEntry => ({ date: '2026-12-22', symptoms, phase, intensity: 2 })

describe('symptomRows', () => {
  it('lists the five most logged, most first', () => {
    const entries = ['a', 'b', 'c', 'd', 'e', 'f'].flatMap((s, i) => Array.from({ length: 6 - i }, () => log([s])))
    expect(symptomRows(entries).map(r => [r.symptom, r.n])).toEqual([['a', 6], ['b', 5], ['c', 4], ['d', 3], ['e', 2]])
  })
  it('names the phase most of them fell in', () => {
    expect(symptomRows([log(['bloated'], 'LUTEAL'), log(['bloated'], 'LUTEAL'), log(['bloated'], 'MENSTRUAL')])[0].mostly).toBe('LUTEAL')
  })
  // One day in each of two phases is an even split. Calling it "mostly" either one would be made up.
  it.each<[string, (PhaseId | null)[]]>([
    ['a single day',               ['LUTEAL']],
    ['an even split',              ['LUTEAL', 'MENSTRUAL']],
    ['no phase over half',         ['LUTEAL', 'LUTEAL', 'MENSTRUAL', 'FOLLICULAR']],
    ['days without a phase',       [null, null]],
    ['mostly days without a phase', [null, null, 'LUTEAL']],
  ])('does not say "mostly" for %s', (_name, phases) => { expect(symptomRows(phases.map(p => log(['bloated'], p)))[0].mostly).toBeNull() })
  it('nothing logged gives no rows', () => { expect(symptomRows([])).toEqual([]) })
})

it('dayList ends today, oldest first, with no day missing', () => {
  expect(dayList('2027-01-02', 4)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
  expect(new Set(dayList('2026-12-22', 35)).size).toBe(35)
})

describe('wording', () => {
  it('says "period" plainly and stays unsure', () => {
    expect(untilCopy(1, 'MENSTRUAL')).toBe('Your next period is probably close — maybe tomorrow.')
    expect(untilCopy(6, 'MENSTRUAL')).toBe('About 6 days until your next period, give or take.')
    expect(untilCopy(1, 'LUTEAL')).toBe('Your luteal days are probably close — maybe tomorrow.')
  })
  it('a one-day phase reads "day 5", not "days 5 – 5"', () => {
    expect(dayRangeLabel(5, 5)).toBe('day 5')
    expect(dayRangeLabel(1, 5)).toBe('days 1 – 5')
  })
  it('the four phases are in cycle order and can be looked up', () => {
    expect(PHASES.map(p => p.id)).toEqual(['MENSTRUAL', 'FOLLICULAR', 'OVULATORY', 'LUTEAL'])
    for (const p of PHASES) expect(PHASE_BY_ID[p.id]).toBe(p)
  })
  it('phase guidance invites, it never instructs', () => {
    expect(JSON.stringify(PHASES)).not.toMatch(/\b(you should|you must|you need to|make sure)\b/i)
  })
  it('every fact has a source, and its links are secure', () => {
    expect(new Set(MYTHS.map(m => m.id)).size).toBe(MYTHS.length)
    for (const { fact, sources } of MYTHS) {
      expect(fact).not.toMatch(/\bshould\b/i)
      expect(sources.length).toBeGreaterThan(0)
      for (const s of sources) if (s.url) expect(new URL(s.url).protocol).toBe('https:')
    }
  })
})
