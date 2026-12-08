'use client'

// No design-reference mock exists for a single past day — built from the journal sheet's paper-card
// language (`InkCard hand` + Caveat date + ruled note) and the check-in's chips. Logged in
// design-reference/MISSING_REFERENCES.md. Read-only on purpose: today is the only editable day.
// Copy describes what was logged; it never grades it (motto-and-voice.md). Anything not logged is left out.

import { InkCard, MoodFace, type MoodFaceProps } from '@/src/components/ui'
import { MOOD_LABELS, STRESS_LABELS } from '@/src/constants/checkin'
import { PHASES } from '@/src/lib/wellness/phases'
import { formatDayLong } from '@/src/lib/format/calendar-dates'
import type { CheckInRecord } from '@/src/types/checkin'

interface DayDetailCardProps {
  record:   CheckInRecord
  onClose?: () => void
}

function hoursWord(h: number): string {
  return `${Number.isInteger(h) ? h : h.toFixed(1)} h`
}

function sunWord(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const rest = min % 60
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`
}

export default function DayDetailCard({ record, onClose }: DayDetailCardProps) {
  const mood = Math.min(5, Math.max(0, record.moodScore - 1)) as NonNullable<MoodFaceProps['index']>
  const phase = record.cyclePhase ? PHASES.find(p => p.id === record.cyclePhase) : undefined

  const energy = Math.min(5, Math.max(0, record.energyScore - 1))

  const meters: { label: string; text: string; value: number; max: number; steps: number }[] = []
  if (record.sleepHours !== null)      meters.push({ label: 'Slept',    text: hoursWord(record.sleepHours), value: record.sleepHours, max: 10, steps: 10 })
  if (record.waterGlasses !== null)    meters.push({ label: 'Water',    text: `${record.waterGlasses} ${record.waterGlasses === 1 ? 'glass' : 'glasses'}`, value: record.waterGlasses, max: 8, steps: 8 })
  if (record.sunlightMinutes !== null) meters.push({ label: 'Daylight', text: sunWord(record.sunlightMinutes), value: record.sunlightMinutes, max: 120, steps: 8 })
  if (record.stressLevel !== null)     meters.push({ label: 'Stress',   text: STRESS_LABELS[record.stressLevel - 1] ?? '', value: record.stressLevel, max: 5, steps: 5 })

  return (
    <InkCard hand handIntensity={2} variant="paper" style={{ padding: 0 }} handSeed={417}>
      <div className="day-card-inner">
        <div className="day-card-head">
          <span className="day-card-face"><MoodFace index={mood} size={52} active /></span>
          <div className="day-card-title">
            <div className="hand day-card-date">{formatDayLong(record.date)}</div>
            <div className="day-card-mood">
              feeling {MOOD_LABELS[mood]}, energy {MOOD_LABELS[energy]}
              {phase ? <span className="day-card-phase" data-phase={phase.id}> · {phase.name.toLowerCase()} phase</span> : null}
            </div>
          </div>
          {onClose && <button type="button" className="wellness-text-btn day-card-close" onClick={onClose}>close</button>}
        </div>

        {meters.length > 0 && (
          <dl className="day-card-meters">
            {meters.map(m => {
              const on = Math.max(m.value > 0 ? 1 : 0, Math.min(m.steps, Math.round((m.value / m.max) * m.steps)))
              return (
                <div key={m.label} className="day-meter">
                  <dt className="eyebrow">{m.label}</dt>
                  <dd>
                    <span className="day-meter-ticks" aria-hidden="true">
                      {Array.from({ length: m.steps }, (_, i) => <i key={i} data-on={i < on ? '' : undefined} />)}
                    </span>
                    <span className="day-meter-text">{m.text}</span>
                  </dd>
                </div>
              )
            })}
          </dl>
        )}

        {record.symptoms.length > 0 && (
          <div className="day-card-group">
            <div className="eyebrow">What felt off</div>
            <ul className="day-card-chips" aria-label="Symptoms that day">
              {record.symptoms.map(x => <li key={x}><span className="chip chip--on day-card-chip">{x}</span></li>)}
            </ul>
          </div>
        )}
        {record.foodGroups.length > 0 && (
          <div className="day-card-group">
            <div className="eyebrow">What you ate</div>
            <ul className="day-card-chips" aria-label="Foods that day">
              {record.foodGroups.map(x => <li key={x}><span className="chip day-card-chip">{x}</span></li>)}
            </ul>
          </div>
        )}
        {record.notes?.trim() && (
          <div className="day-card-note">
            <div className="eyebrow">A note you left</div>
            <p className="hand">{record.notes}</p>
          </div>
        )}
      </div>
    </InkCard>
  )
}
