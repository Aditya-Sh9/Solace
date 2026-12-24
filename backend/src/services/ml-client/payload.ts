import type { CheckInPayload } from './schema'

interface CheckInRow {
  date:            Date
  sleepHours:      number | null
  waterGlasses:    number | null
  sunlightMinutes: number | null
  stressLevel:     number | null
  symptoms:        string[]
  foodGroups:      string[]
  moodScore:       number
  energyScore:     number
}

/** One check-in as the ML service reads it. */
export function toMlPayload(r: CheckInRow): CheckInPayload {
  return {
    date:             r.date.toISOString().slice(0, 10),
    sleep_hours:      r.sleepHours,
    water_glasses:    r.waterGlasses,
    sunlight_minutes: r.sunlightMinutes,
    stress_level:     r.stressLevel,
    symptom_count:    r.symptoms.length,
    // No food tapped means it wasn't logged, not that nothing was eaten.
    food_group_count: r.foodGroups.length > 0 ? r.foodGroups.length : null,
    mood_score:       r.moodScore,
    energy_level:     r.energyScore,
  }
}

/**
 * Which day a next-day prediction is about, given the newest check-in it was made from.
 * Null when that check-in is too old for the prediction to still mean anything.
 */
export function predictionDay(lastCheckIn: Date, today: Date): 'today' | 'tomorrow' | null {
  const daysAgo = Math.round((today.getTime() - lastCheckIn.getTime()) / 86_400_000)
  if (daysAgo <= 0) return 'tomorrow'
  return daysAgo === 1 ? 'today' : null
}
