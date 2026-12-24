import type { CheckInSnapshot, ProfileSnapshot, Flag } from '../types'

export function sustainedStressRule(
  _profile: ProfileSnapshot,
  checkIns: CheckInSnapshot[],
): Flag | null {
  const stressValues = checkIns
    .map(c => c.stressLevel)
    .filter((s): s is number => s !== null)

  if (stressValues.length < 5) return null

  const highStressDays = stressValues.filter(s => s >= 4).length
  if (highStressDays < 5) return null

  return {
    id: 'SUSTAINED_STRESS',
    facts: { stress_days: String(highStressDays), stress_logged: String(stressValues.length) },
    evidence: [
      `High stress (level ≥4) on ${highStressDays} of ${stressValues.length} logged days`,
      // The engine asks for two signs. With only the line above, this rule could never fire.
      `Average stress ${(stressValues.reduce((a, b) => a + b, 0) / stressValues.length).toFixed(1)} of 5 across the week`,
    ],
    confidence: Math.min(0.9, 0.5 + highStressDays * 0.08),
  }
}
