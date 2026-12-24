// User-facing labels for symptom and food group chips.
// Written in human voice — never clinical, never list-of-symptoms.
// Read motto-and-voice.md before editing these strings.

export const SYMPTOM_OPTIONS = [
  'brain fog',
  'low energy',
  'mood feels heavy',
  'tight chest',
  'trouble sleeping',
  'headache',
  'appetite changes',
  'muscle ache',
  'feeling anxious',
  'irritable',
  'bloated',
  'fatigue',
] as const

// The backend's food rules match these exact strings (rule-engine/rules/deficiency.ts, held together by a
// test). Renaming one here means renaming it there; past check-ins keep the old name.
export const FOOD_GROUP_OPTIONS = [
  'leafy greens',
  'other vegetables',
  'fruit',
  'whole grains',
  'legumes',
  'nuts & seeds',
  'dairy',
  'fish / seafood',
  'red meat',
  'eggs',
  'processed / fast food',
  'sweets',
] as const

export const MOOD_LABELS = [
  'very low',
  'low',
  'okay',
  'good',
  'great',
  'amazing',
] as const

export const STRESS_LABELS = [
  'calm',
  'a little',
  'moderate',
  'high',
  'very high',
] as const
