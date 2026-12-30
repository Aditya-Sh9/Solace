'use client'

// Symptom pattern over time (roadmap 6.21). No mock (MISSING_REFERENCES.md): a dot grid of the
// last five weeks — one row per symptom you've logged most, one column per day, dot size by how
// strong it felt, columns tinted by phase. Each row notes which phase it most often fell in,
// which is the pattern worth noticing. Independent fetch; refetches when today's log is kept.
// Phones show the last two weeks (CSS hides the earlier columns — 35 dots don't fit 300px).

import { useEffect, useMemo, useState } from 'react'
import { InkButton } from '@/src/components/ui'
import { getSymptomHistory } from '@/src/lib/api/wellness'
import { PHASE_BY_ID, PHASES, type PhaseId } from '@/src/lib/wellness/phases'
import { dayList, symptomRows } from '@/src/lib/wellness/symptom-rows'
import type { SymptomLogEntry } from '@/src/types/wellness'

const DAYS = 35
const PHONE_DAYS = 14
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`)
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`
}

interface SymptomHistoryProps {
  today:   string
  version: number   // bumps when today's log is kept, to refetch
}

export default function SymptomHistory({ today, version }: SymptomHistoryProps) {
  const [entries, setEntries] = useState<SymptomLogEntry[] | null>(null)
  const [isError, setIsError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    getSymptomHistory(DAYS).then(({ data, error }) => {
      if (cancelled) return
      if (error || !data) { console.error('[wellness] history failed:', error); setIsError(true); return }
      setIsError(false)
      setEntries(data)
    })
    return () => { cancelled = true }
  }, [version, attempt])

  const days = useMemo(() => dayList(today, DAYS), [today])
  const byDate = useMemo(() => new Map((entries ?? []).map(e => [e.date, e])), [entries])

  const rows = useMemo(() => symptomRows(entries ?? []), [entries])

  if (isError) {
    return (
      <div className="symptom-history-state">
        <p>Your log didn&apos;t load just now — not your fault.</p>
        <InkButton size="sm" variant="ghost" onClick={() => setAttempt(a => a + 1)}>Try again</InkButton>
      </div>
    )
  }
  if (!entries) return <div className="symptom-history-skeleton ink-pulse" aria-hidden />
  if (rows.length === 0) {
    return (
      <p className="symptom-history-state hand">
        Nothing logged yet. Tap a few true things on a few days, and a shape starts to show here.
      </p>
    )
  }

  return (
    <div className="symptom-history">
      <ul className="sr-only">
        {rows.map(r => (
          <li key={r.symptom}>
            {r.symptom}: {r.n} {r.n === 1 ? 'day' : 'days'} in the last five weeks
            {r.mostly ? `, mostly in your ${PHASE_BY_ID[r.mostly].name.toLowerCase()} days` : ''}
          </li>
        ))}
      </ul>

      <div className="symptom-history-grid" aria-hidden>
        <span />
        {days.map((d, i) => (
          <span key={d} className="symptom-history-phase" data-phase={byDate.get(d)?.phase ?? undefined} data-early={i < DAYS - PHONE_DAYS || undefined} />
        ))}
        {rows.map(r => (
          <Row key={r.symptom} label={r.symptom} mostly={r.mostly} days={days} byDate={byDate} />
        ))}
        <span />
        {days.map((d, i) => (
          <span key={`l-${d}`} className="symptom-history-date" data-early={i < DAYS - PHONE_DAYS || undefined}>
            {(DAYS - 1 - i) % 7 === 0 ? shortDate(d) : ''}
          </span>
        ))}
      </div>

      <div className="phase-legend" aria-hidden>
        {PHASES.map(p => (
          <span key={p.id}><i data-phase={p.id} />{p.name.toLowerCase()}</span>
        ))}
      </div>
    </div>
  )
}

function Row({ label, mostly, days, byDate }: { label: string; mostly: PhaseId | null; days: string[]; byDate: Map<string, SymptomLogEntry> }) {
  return (
    <>
      <span className="symptom-history-label">
        {label}
        {mostly && <span className="hand symptom-history-mostly">mostly {PHASE_BY_ID[mostly].name.toLowerCase()}</span>}
      </span>
      {days.map((d, i) => {
        const e = byDate.get(d)
        const isOn = !!e?.symptoms.includes(label)
        return (
          <span key={d} className="symptom-history-cell" data-early={i < DAYS - PHONE_DAYS || undefined}>
            {isOn && <i data-strength={e?.intensity ?? 2} />}
          </span>
        )
      })}
    </>
  )
}
