import { describe, it, expect } from 'vitest'
import { runRuleEngine, type CheckInSnapshot } from '../index'

const blank: CheckInSnapshot = { moodScore: 4, energyScore: 4, sleepHours: null, waterGlasses: null, sunlightMinutes: null, stressLevel: null, symptoms: [], foodGroups: [] }
const days  = (n: number, o: Partial<CheckInSnapshot>) => Array.from({ length: n }, () => ({ ...blank, ...o }))
const flags = (checkIns: CheckInSnapshot[], activityLevel: string | null = 'SEDENTARY', dietaryPattern: string | null = 'VEGAN') =>
  runRuleEngine({ activityLevel, dietaryPattern }, checkIns).flags.map(f => f.id)

describe('the edges of the rules', () => {
  it('nothing logged raises nothing', () => { expect(flags([])).toEqual([]) })
  it('a week of unanswered questions raises nothing', () => { expect(flags(days(7, {}))).toEqual([]) })

  it('little daylight counts only for someone who says they are not very active', () => {
    const indoors = days(7, { sunlightMinutes: 5 })
    expect(flags(indoors, 'SEDENTARY')).toContain('SEDENTARY')
    expect(flags(indoors, 'LIGHTLY_ACTIVE')).toContain('SEDENTARY')
    for (const level of ['MODERATELY_ACTIVE', 'VERY_ACTIVE', null]) expect(flags(indoors, level)).not.toContain('SEDENTARY')
  })
  it('and needs five such days, of ten minutes or less', () => {
    expect(flags([...days(4, { sunlightMinutes: 10 }), ...days(3, { sunlightMinutes: 11 })])).not.toContain('SEDENTARY')
    expect(flags([...days(5, { sunlightMinutes: 10 }), ...days(2, { sunlightMinutes: 11 })])).toContain('SEDENTARY')
  })
  it('B12 is only raised for a plant-based diet', () => {
    const foggy = days(7, { symptoms: ['brain fog', 'fatigue'] })
    expect(flags(foggy, null, 'VEGETARIAN')).toContain('B12')
    for (const diet of ['OMNIVORE', 'PESCATARIAN', null]) expect(flags(foggy, null, diet)).not.toContain('B12')
  })
  it('exactly six hours is not a short night', () => {
    expect(flags(days(7, { sleepHours: 6 }))).not.toContain('SLEEP_DEBT')
    expect(flags(days(7, { sleepHours: 5.9 }))).toContain('SLEEP_DEBT')
  })
})
