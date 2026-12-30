import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { generateFirstInsight } from '../insight-service'
import { validateTone } from '../gemini/validate'

const second = (o: Parameters<typeof generateFirstInsight>[0]) => generateFirstInsight(o)[1].title
const TIRED = 'A quiet thing to notice.', TIRED_SHORT = 'Something we noticed.', STRESS_SHORT = 'There might be a pattern here.', NOTHING = "We're just getting started."

describe('generateFirstInsight', () => {
  it('always opens with the same welcome, then one more card', () => {
    for (const o of [{}, { symptoms: ['Fatigue'], sleepHours: 4, stressLevel: 5 }]) {
      const cards = generateFirstInsight(o)
      expect(cards).toHaveLength(2)
      expect(cards[0]).toMatchObject({ type: 'ENCOURAGEMENT', title: "We're listening." })
    }
  })

  it.each([
    ['tired and short of sleep',     { symptoms: ['Fatigue'], sleepHours: 5 },                  TIRED_SHORT],
    ['stressed and short of sleep',  { stressLevel: 4, sleepHours: 5 },                         STRESS_SHORT],
    ['all three: tiredness first',   { symptoms: ['Fatigue'], stressLevel: 5, sleepHours: 5 },  TIRED_SHORT],
    ['tired only',                   { symptoms: ['Low energy'], sleepHours: 8 },               TIRED],
    ['exactly six hours is not short', { stressLevel: 5, sleepHours: 6 },                       NOTHING],
    ['stress 3 is not high',         { stressLevel: 3, sleepHours: 4 },                         NOTHING],
    ['sleep skipped is not "short"', { stressLevel: 5 },                                        NOTHING],
    ['nothing answered',             {},                                                        NOTHING],
  ])('%s', (_name, profile, title) => { expect(second(profile)).toBe(title) })

  it('recognises the real onboarding chips for tiredness, and only those', () => {
    const page  = readFileSync(join(__dirname, '../../../../frontend/src/components/onboarding/steps/StepSymptoms.tsx'), 'utf8')
    const chips = [...page.matchAll(/label: '([^']+)'/g)].map(m => m[1])
    expect(chips.filter(c => second({ symptoms: [c] }) === TIRED)).toEqual(['Fatigue', 'Low energy'])
  })

  it('raises no nutrient flags and says nothing clinical on day one', () => {
    for (const o of [{ symptoms: ['Fatigue'], sleepHours: 4 }, { stressLevel: 5, sleepHours: 4 }, { symptoms: ['Fatigue'] }, {}])
      for (const card of generateFirstInsight(o)) {
        expect(card.flags).toEqual([])
        // Two allowed uses: "not here to diagnose", and tiredness having "a dozen different causes".
        expect(validateTone(card.body.replace(/not here to diagnose|a dozen different causes/, '')).hits).toEqual([])
      }
  })
})
