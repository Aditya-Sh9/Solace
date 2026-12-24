import type { CheckInSnapshot, ProfileSnapshot, Flag } from '../types'

type RuleFn = (profile: ProfileSnapshot, checkIns: CheckInSnapshot[]) => Flag | null

// These must match the check-in chips exactly (frontend/src/constants/checkin.ts). They once didn't,
// and people eating red meat and greens daily were told their iron foods were scarce.
// __tests__/food-chips.test.ts holds the two lists together.
export const IRON_FOODS      = ['red meat', 'fish / seafood', 'legumes', 'leafy greens']
export const FRUIT_VEG_FOODS = ['fruit', 'leafy greens', 'other vegetables']
const PLANT_BASED_DIETS = ['VEGAN', 'VEGETARIAN']

// Days where any food was tapped. An empty list means "not logged", never "ate none of it".
function daysWithFood(checkIns: CheckInSnapshot[]): CheckInSnapshot[] {
  return checkIns.filter(c => c.foodGroups.length > 0)
}

function ateAny(checkIn: CheckInSnapshot, foods: string[]): boolean {
  return checkIn.foodGroups.some(g => foods.includes(g.toLowerCase()))
}

function hasSym(checkIn: CheckInSnapshot, ...terms: string[]): boolean {
  return checkIn.symptoms.some(s =>
    terms.some(t => s.toLowerCase().includes(t))
  )
}

export const ironRule: RuleFn = (_profile, checkIns) => {
  const fatigueDays = checkIns.filter(c =>
    hasSym(c, 'fatigue', 'tired', 'exhausted', 'low energy', 'no energy')
  )
  if (fatigueDays.length < 3) return null

  const foodDays = daysWithFood(checkIns)
  const lowIronFoodDays = foodDays.filter(c => !ateAny(c, IRON_FOODS))
  if (lowIronFoodDays.length < 4) return null

  const hasCognitiveSym = checkIns.some(c =>
    hasSym(c, 'irritab', 'brain fog', 'foggy', 'concentration', 'focus')
  )
  if (!hasCognitiveSym) return null

  return {
    id: 'IRON',
    facts: { tired_days: String(fatigueDays.length), low_iron_days: String(lowIronFoodDays.length), food_days: String(foodDays.length), days: String(checkIns.length) },
    evidence: [
      `Fatigue or low-energy symptoms logged on ${fatigueDays.length} of ${checkIns.length} days`,
      `Low iron-rich food intake on ${lowIronFoodDays.length} of ${foodDays.length} days with food logged`,
      'Cognitive or mood symptoms also present (irritability, brain fog)',
    ],
    confidence: Math.min(0.9, 0.5 + fatigueDays.length * 0.1),
  }
}

export const vitaminDRule: RuleFn = (_profile, checkIns) => {
  // 1 = very low, 2 = low; 3 is "okay", which isn't a low mood.
  const lowMoodDays = checkIns.filter(c => c.moodScore <= 2)
  if (lowMoodDays.length < 4) return null

  const lowSunlightDays = checkIns.filter(c =>
    c.sunlightMinutes !== null && c.sunlightMinutes <= 15
  )
  if (lowSunlightDays.length < 5) return null

  return {
    id: 'VITAMIN_D',
    facts: { low_mood_days: String(lowMoodDays.length), indoor_days: String(lowSunlightDays.length), days: String(checkIns.length) },
    evidence: [
      `Low mood (score ≤2) on ${lowMoodDays.length} of ${checkIns.length} days`,
      `Very limited sunlight (≤15 min) on ${lowSunlightDays.length} of ${checkIns.length} days`,
    ],
    confidence: 0.7,
  }
}

export const magnesiumRule: RuleFn = (_profile, checkIns) => {
  const poorSleepDays = checkIns.filter(c =>
    c.sleepHours !== null && c.sleepHours < 6
  )
  if (poorSleepDays.length < 3) return null

  const highStressDays = checkIns.filter(c =>
    c.stressLevel !== null && c.stressLevel >= 4
  )
  if (highStressDays.length < 3) return null

  const hasAnxietySym = checkIns.some(c =>
    hasSym(c, 'anxiety', 'anxious', 'tension', 'tense', 'restless', 'worry')
  )
  if (!hasAnxietySym) return null

  return {
    id: 'MAGNESIUM',
    facts: { short_nights: String(poorSleepDays.length), stress_days: String(highStressDays.length), days: String(checkIns.length) },
    evidence: [
      `Poor sleep (<6h) on ${poorSleepDays.length} of ${checkIns.length} days`,
      `High stress (level ≥4) on ${highStressDays.length} of ${checkIns.length} days`,
      'Anxiety or tension symptoms logged at least once',
    ],
    confidence: 0.65,
  }
}

export const b12Rule: RuleFn = (profile, checkIns) => {
  if (!profile.dietaryPattern || !PLANT_BASED_DIETS.includes(profile.dietaryPattern)) return null

  const brainFogDays = checkIns.filter(c =>
    hasSym(c, 'brain fog', 'foggy', 'concentration', 'focus', 'mental clarity')
  )
  if (brainFogDays.length < 3) return null

  const fatigueDays = checkIns.filter(c =>
    hasSym(c, 'fatigue', 'tired', 'exhausted', 'low energy')
  )
  if (fatigueDays.length < 2) return null

  return {
    id: 'B12',
    facts: { foggy_days: String(brainFogDays.length), tired_days: String(fatigueDays.length), days: String(checkIns.length) },
    evidence: [
      `Plant-based diet (${profile.dietaryPattern.toLowerCase()})`,
      `Brain fog or concentration issues on ${brainFogDays.length} of ${checkIns.length} days`,
      `Fatigue symptoms on ${fatigueDays.length} of ${checkIns.length} days`,
    ],
    confidence: 0.75,
  }
}

export const vitaminCRule: RuleFn = (_profile, checkIns) => {
  const lowEnergyDays = checkIns.filter(c => c.energyScore <= 2)
  if (lowEnergyDays.length < 4) return null

  const foodDays = daysWithFood(checkIns)
  const lowFruitVegDays = foodDays.filter(c => !ateAny(c, FRUIT_VEG_FOODS))
  if (lowFruitVegDays.length < 4) return null

  return {
    id: 'VITAMIN_C',
    facts: { low_energy_days: String(lowEnergyDays.length), low_fruit_days: String(lowFruitVegDays.length), food_days: String(foodDays.length), days: String(checkIns.length) },
    evidence: [
      `Low energy (score ≤2) on ${lowEnergyDays.length} of ${checkIns.length} days`,
      `Low fruit and vegetable intake on ${lowFruitVegDays.length} of ${foodDays.length} days with food logged`,
    ],
    confidence: 0.6,
  }
}
