import { describe, it, expect } from 'vitest'
import { toMlPayload, predictionDay } from '../payload'
import { patternToCopy } from '../translate'

const day = (s: string) => new Date(`${s}T00:00:00Z`)

describe('toMlPayload', () => {
  const row = {
    date: day('2026-12-22'), sleepHours: null, waterGlasses: 4, sunlightMinutes: null, stressLevel: 2,
    symptoms: [], foodGroups: [] as string[], moodScore: 4, energyScore: 3,
  }
  it('keeps unlogged values null and reads no food tapped as unlogged', () => {
    expect(toMlPayload(row)).toMatchObject({ date: '2026-12-22', sleep_hours: null, food_group_count: null, symptom_count: 0 })
    expect(toMlPayload({ ...row, foodGroups: ['fruit', 'eggs'] }).food_group_count).toBe(2)
  })
})

describe('predictionDay', () => {
  it('names the day after the newest check-in, or nothing once it has passed', () => {
    const today = day('2026-12-22')
    expect(predictionDay(day('2026-12-22'), today)).toBe('tomorrow')
    expect(predictionDay(day('2026-12-21'), today)).toBe('today')
    expect(predictionDay(day('2026-12-20'), today)).toBeNull()
  })
})

describe('negative pattern copy', () => {
  // negative = MORE of the feature goes with a LOWER score. "Less sleep … lower" is the opposite claim.
  it('never says that less of something goes with a lower score', () => {
    for (const feature of ['sleep_hours', 'water_glasses', 'sunlight_minutes', 'stress_level', 'food_group_count', 'symptom_count']) {
      for (const target of ['mood', 'energy'] as const) {
        const copy = patternToCopy({ feature, direction: 'negative', target, strength: 0.5 })!
        expect(copy).not.toMatch(/\bless\b/i)
        if (!/worth noticing about/.test(copy)) {
          expect(copy).toMatch(/\b(more|longer|higher)\b/i)
          expect(copy).toMatch(/\b(lower|dipping)\b/i)
        }
      }
    }
  })
})
