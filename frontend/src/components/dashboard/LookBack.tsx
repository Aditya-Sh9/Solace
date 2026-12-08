'use client'

// "Look back": a calendar of the days you checked in, and what any one of them held. No design-reference
// mock exists — see design-reference/MISSING_REFERENCES.md. Read-only: today is the only editable day.

import { useEffect, useMemo, useState } from 'react'
import { HandDrawnUnderline } from '@/src/components/ui/Illustrations'
import InkCalendar from '@/src/components/ui/InkCalendar'
import DayDetailCard from './DayDetailCard'
import { HandDrawnFrame, InkCard, MoodFace, type MoodFaceProps } from '@/src/components/ui'
import { addDays, dayKey, formatDayLong } from '@/src/lib/format/calendar-dates'
import type { CheckinHistory } from '@/src/hooks/use-checkin-history'

export interface SelectedDay {
  day:  string
  /** Where it was picked: a graph dot opens its card under the graph, the calendar opens it here. */
  from: 'graph' | 'calendar'
}

interface LookBackProps {
  history:  CheckinHistory
  selected: SelectedDay | null
  onPick:   (day: string | null) => void
}

export default function LookBack({ history, selected, onPick }: LookBackProps) {
  const { byDay, isFull, hasFailed, loadAll, records } = history
  // Client-only (this renders after the dashboard fetch), and the same UTC "today" the server stamps check-ins with.
  const [today] = useState(() => new Date().toISOString().slice(0, 10))

  useEffect(() => { loadAll() }, [loadAll])

  const marked = useMemo(() => new Set(byDay.keys()), [byDay])
  const oldestSeed = records.length > 0 ? dayKey(records[records.length - 1].date) : today
  const record = selected?.from === 'calendar' ? byDay.get(selected.day) : undefined
  const isWaiting = selected?.from === 'calendar' && !record && !isFull && !hasFailed && selected.day < oldestSeed

  return (
    <section className="lookback" aria-labelledby="lookback-title">
      <div className="lookback-head">
        <h3 id="lookback-title" className="serif lookback-title">Look back</h3>
        <HandDrawnUnderline width={96} />
        <p className="lookback-sub">Any day you checked in is marked. Pick one to see what it held.</p>
      </div>

      <div className="lookback-body">
        <div className="lookback-cal">
          <InkCard hand handIntensity={2.4} variant="paper" handSeed={611} style={{ padding: '18px 16px 14px', height: '100%' }}>
          <InkCalendar
            value={selected?.day ?? ''}
            onChange={day => onPick(day)}
            min={addDays(today, -365)}
            max={today}
            today={today}
            marked={marked}
          />
          </InkCard>
        </div>

        <div className="lookback-detail" aria-live="polite">
          {record ? (
            <DayDetailCard record={record} onClose={() => onPick(null)} />
          ) : selected?.from === 'calendar' ? (
            <p className="hand lookback-note">
              {isWaiting ? 'Turning back the pages…'
                : hasFailed && !isFull ? 'The older pages would not open just now — try again in a moment.'
                : 'Nothing logged that day — which is fine.'}
            </p>
          ) : (
            <div className="lookback-recent">
              <p className="hand lookback-note">
                {selected ? 'That day is open under the graph. Or wander back to another:' : 'Not sure where to look? Start with a recent day.'}
              </p>
              <ul className="lookback-recent-list">
                {records.slice(0, 5).map(r => {
                  const k = dayKey(r.date)
                  const bits = [
                    r.sleepHours !== null ? `slept ${Number.isInteger(r.sleepHours) ? r.sleepHours : r.sleepHours.toFixed(1)} h` : null,
                    r.waterGlasses !== null ? `${r.waterGlasses} ${r.waterGlasses === 1 ? 'glass' : 'glasses'}` : null,
                  ].filter(Boolean).join(' · ')
                  return (
                    <li key={k}>
                      <button type="button" className="lookback-recent-row" data-active={selected?.day === k ? '' : undefined} onClick={() => onPick(k)}>
                        <HandDrawnFrame seed={k.length * 31 + r.moodScore * 7 + Number(k.slice(-2))} jitter={1.6} fill={selected?.day === k ? 'var(--accent-wash)' : 'var(--paper)'} stroke="var(--ink-soft)" />
                        <span className="lookback-recent-face"><MoodFace index={Math.min(5, Math.max(0, r.moodScore - 1)) as NonNullable<MoodFaceProps['index']>} size={30} /></span>
                        <span className="lookback-recent-text">
                          <span className="hand lookback-recent-date">{formatDayLong(r.date)}</span>
                          {bits && <span className="lookback-recent-bits">{bits}</span>}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
