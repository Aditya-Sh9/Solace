// The symptom chart's rows: what was logged most, and which phase it mostly fell in.

import type { PhaseId } from './phases'
import type { SymptomLogEntry } from '@/src/types/wellness'

const MAX_ROWS = 5

export interface SymptomRow { symptom: string; n: number; mostly: PhaseId | null }

/** The last `count` days as YYYY-MM-DD, oldest first, ending today. */
export function dayList(today: string, count: number): string[] {
  const end = Date.parse(`${today}T00:00:00Z`)
  return Array.from({ length: count }, (_, i) => new Date(end - (count - 1 - i) * 86_400_000).toISOString().slice(0, 10))
}

export function symptomRows(entries: SymptomLogEntry[]): SymptomRow[] {
  const counts = new Map<string, { n: number; phases: Partial<Record<PhaseId, number>> }>()
  for (const e of entries) {
    for (const s of e.symptoms) {
      const c = counts.get(s) ?? { n: 0, phases: {} }
      c.n++
      if (e.phase) c.phases[e.phase] = (c.phases[e.phase] ?? 0) + 1
      counts.set(s, c)
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1].n - a[1].n)
    .slice(0, MAX_ROWS)
    .map(([symptom, c]) => {
      const top = (Object.entries(c.phases) as [PhaseId, number][]).sort((a, b) => b[1] - a[1])[0]
      // Only call it "mostly" when that phase holds more than half of the days; an even split isn't "mostly" either one.
      const mostly = top && c.n >= 2 && top[1] / c.n > 0.5 ? top[0] : null
      return { symptom, n: c.n, mostly }
    })
}
