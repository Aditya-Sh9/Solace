import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runRuleEngine, type CheckInSnapshot } from '../index'
import { IRON_FOODS, FRUIT_VEG_FOODS } from '../rules/deficiency'

// Read as text, not imported: the backend never depends on frontend source. The rules only work if
// they use the exact strings the check-in chips send.
const source = readFileSync(join(__dirname, '../../../../../frontend/src/constants/checkin.ts'), 'utf8')
const block  = source.match(/FOOD_GROUP_OPTIONS = \[([\s\S]*?)\]/)![1]
const chips  = [...block.matchAll(/'([^']+)'/g)].map(m => m[1])

const profile = { dietaryPattern: 'OMNIVORE', activityLevel: 'MODERATELY_ACTIVE' }
const week = (o: Partial<CheckInSnapshot>): CheckInSnapshot[] => Array.from({ length: 7 }, () => ({
  moodScore: 4, energyScore: 4, sleepHours: null, waterGlasses: null, sunlightMinutes: null,
  stressLevel: null, symptoms: [], foodGroups: [], ...o,
}))
const flags = (o: Partial<CheckInSnapshot>) => runRuleEngine(profile, week(o)).flags.map(f => f.id)
const worn = { energyScore: 2, symptoms: ['fatigue', 'brain fog'] }

describe('food rules and the real check-in chips', () => {
  it('every food the rules look for is a chip someone can tap', () => {
    expect(chips.length).toBeGreaterThan(5)
    for (const food of [...IRON_FOODS, ...FRUIT_VEG_FOODS]) expect(chips).toContain(food)
  })

  it('eating red meat, greens and fruit daily raises no food flag', () => {
    expect(flags({ ...worn, foodGroups: ['red meat', 'leafy greens', 'fruit'] })).toEqual([])
  })

  it('each iron food and each fruit or vegetable counts on its own', () => {
    for (const f of IRON_FOODS)      expect(flags({ ...worn, foodGroups: [f] })).not.toContain('IRON')
    for (const f of FRUIT_VEG_FOODS) expect(flags({ ...worn, foodGroups: [f] })).not.toContain('VITAMIN_C')
  })

  it('still notices when they really are missing', () => {
    expect(flags({ ...worn, foodGroups: ['whole grains', 'sweets'] })).toEqual(expect.arrayContaining(['IRON', 'VITAMIN_C']))
  })

  it('food that was not logged is not treated as food that was not eaten', () => {
    expect(flags({ ...worn, foodGroups: [] })).toEqual([])
  })

  it('an "okay" week with nothing else logged raises nothing', () => {
    expect(flags({ moodScore: 3, energyScore: 3 })).toEqual([])
    expect(flags({ moodScore: 3, sunlightMinutes: 5 })).not.toContain('VITAMIN_D')
  })
})
