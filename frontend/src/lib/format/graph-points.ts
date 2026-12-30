// What the mood graph draws, worked out from check-ins. Pure, so the component only has to draw it.

import type { CheckInRecord } from '@/src/types/checkin'

export type RangeId = 'week' | 'month' | '3months' | 'all'

export interface GraphPoint {
  date:        string
  moodScore:   number
  energyScore: number
  cyclePhase?: string | null   // daily points only; averaged buckets have none
}

export function trendCopy(moodData: number[]): string {
  if (moodData.length < 3) return 'Your first few days — patterns will start to show.'
  const avg = moodData.reduce((a, b) => a + b, 0) / moodData.length
  const last = moodData.slice(-3).reduce((a, b) => a + b, 0) / 3
  if (last > avg + 0.5) return 'Things have been lifting a little lately. Worth noticing.'
  if (last < avg - 0.5) return 'A heavier patch recently. It will not stay this way.'
  return 'Mostly steady. A little up and down — that is normal.'
}

// Beyond ~45 daily points a hand-drawn line gets too cramped to read (and the axis
// labels overlap). Wider ranges are shown as weekly (3 months) or monthly (all time)
// averages instead — still an honest picture of the trend, just at a readable zoom level.
function daysSinceEpoch(d: Date): number {
  return Math.floor(d.getTime() / 86_400_000)
}

function aggregate(records: CheckInRecord[], keyFn: (d: Date) => string): GraphPoint[] {
  const buckets = new Map<string, CheckInRecord[]>()
  for (const r of records) {
    const key = keyFn(new Date(r.date))
    const bucket = buckets.get(key)
    if (bucket) bucket.push(r)
    else buckets.set(key, [r])
  }
  return Array.from(buckets.values()).map(group => ({
    date:        group[group.length - 1].date, // most recent day in the bucket labels it
    moodScore:   group.reduce((a, r) => a + r.moodScore, 0) / group.length,
    energyScore: group.reduce((a, r) => a + r.energyScore, 0) / group.length,
  }))
}

export function toGraphPoints(ascending: CheckInRecord[], rangeId: RangeId): GraphPoint[] {
  if (ascending.length <= 45 || rangeId === 'week' || rangeId === 'month') {
    return ascending.map(r => ({ date: r.date, moodScore: r.moodScore, energyScore: r.energyScore, cyclePhase: r.cyclePhase ?? null }))
  }
  if (rangeId === '3months') {
    return aggregate(ascending, d => String(Math.floor(daysSinceEpoch(d) / 7)))
  }
  return aggregate(ascending, d => `${d.getUTCFullYear()}-${d.getUTCMonth()}`)
}
