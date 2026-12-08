'use client'

// No design-reference mock exists for a calendar — built from the onboarding option-card language
// (selected = accent wash + ring + small tilt) and the check-in's hand-cut radii. Logged in
// design-reference/MISSING_REFERENCES.md. Structure borrowed from common date pickers (month header,
// 7-column grid, roving focus), look is ours.

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from './Icons'
import {
  addDays, addMonths, clampIso, daysInMonth, formatSpoken, MONTHS_LONG, parseIso, toIso, weekdayOf,
} from '@/src/lib/format/calendar-dates'

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const
const WEEKDAYS_SPOKEN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const

export interface InkCalendarProps {
  /** Picked day as YYYY-MM-DD, or '' for none. */
  value:     string
  onChange:  (iso: string) => void
  min?:      string
  max?:      string
  /** Draws a quiet dashed ring round this day. */
  today?:    string
  /** Days that carry something (a check-in): a small ink dot under the number. */
  marked?:   ReadonlySet<string>
  /** Month to open on while nothing is picked. */
  openOn?:   string
  /** Move keyboard focus onto the grid when it mounts (the popover case). */
  autoFocus?: boolean
}

function weeksOf(focus: string): (string | null)[][] {
  const { y, m } = parseIso(focus)
  const first = toIso({ y, m, d: 1 })
  const lead = weekdayOf(first)
  const cells: (string | null)[] = Array.from({ length: lead }, () => null)
  for (let d = 1; d <= daysInMonth(y, m); d++) cells.push(toIso({ y, m, d }))
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export default function InkCalendar({ value, onChange, min, max, today, marked, openOn, autoFocus = false }: InkCalendarProps) {
  // `focus` is both the roving-tabindex day and the month on show.
  const [focus, setFocus] = useState(() =>
    clampIso(value || openOn || today || max || new Date().toISOString().slice(0, 10), min, max))
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    // The parent moved the selection (e.g. a graph dot): follow it. Render-time sync, not an effect.
    setPrevValue(value)
    if (value) setFocus(clampIso(value, min, max))
  }

  const gridRef = useRef<HTMLDivElement>(null)
  const pendingFocus = useRef(autoFocus)
  useEffect(() => {
    if (!pendingFocus.current) return
    pendingFocus.current = false
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${focus}"]`)?.focus()
  }, [focus])

  const { y, m } = parseIso(focus)
  const firstOfMonth = toIso({ y, m, d: 1 })
  const lastOfMonth = toIso({ y, m, d: daysInMonth(y, m) })
  const canPrev = !min || addDays(firstOfMonth, -1) >= min
  const canNext = !max || addDays(lastOfMonth, 1) <= max

  const move = (next: string) => {
    pendingFocus.current = true
    setFocus(clampIso(next, min, max))
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, () => string> = {
      ArrowLeft:  () => addDays(focus, -1),
      ArrowRight: () => addDays(focus, 1),
      ArrowUp:    () => addDays(focus, -7),
      ArrowDown:  () => addDays(focus, 7),
      PageUp:     () => addMonths(focus, -1),
      PageDown:   () => addMonths(focus, 1),
      Home:       () => addDays(focus, -weekdayOf(focus)),
      End:        () => addDays(focus, 6 - weekdayOf(focus)),
    }
    const go = step[e.key]
    if (!go) return
    e.preventDefault()
    move(go())
  }

  const isOut = (iso: string) => (!!min && iso < min) || (!!max && iso > max)

  return (
    <div className="ink-cal">
      <div className="ink-cal-head">
        <button type="button" className="ink-cal-nav" aria-label="Previous month"
          disabled={!canPrev} onClick={() => setFocus(clampIso(addMonths(focus, -1), min, max))}>
          <Icon.ChevronLeft size={16} />
        </button>
        <div className="ink-cal-title hand" aria-live="polite">{MONTHS_LONG[m]} {y}</div>
        <button type="button" className="ink-cal-nav" aria-label="Next month"
          disabled={!canNext} onClick={() => setFocus(clampIso(addMonths(focus, 1), min, max))}>
          <Icon.ChevronRight size={16} />
        </button>
      </div>

      <div role="grid" aria-label={`${MONTHS_LONG[m]} ${y}`} ref={gridRef} onKeyDown={onKeyDown}>
        <div role="row" className="ink-cal-row">
          {WEEKDAYS.map((w, i) => (
            <span key={w} role="columnheader" aria-label={WEEKDAYS_SPOKEN[i]} className="ink-cal-dow eyebrow">{w}</span>
          ))}
        </div>
        {weeksOf(focus).map((week, wi) => (
          <div role="row" className="ink-cal-row" key={wi}>
            {week.map((iso, di) => {
              if (!iso) return <span role="gridcell" key={di} className="ink-cal-blank" />
              const out = isOut(iso)
              const has = marked?.has(iso) ?? false
              return (
                <span role="gridcell" key={iso} aria-selected={iso === value}>
                  <button
                    type="button"
                    className="ink-cal-day"
                    data-iso={iso}
                    data-selected={iso === value || undefined}
                    data-today={iso === today || undefined}
                    data-marked={has || undefined}
                    disabled={out}
                    tabIndex={iso === focus ? 0 : -1}
                    aria-label={`${formatSpoken(iso)}${has ? ', has a check-in' : ''}`}
                    onClick={() => { setFocus(iso); onChange(iso) }}
                  >
                    {parseIso(iso).d}
                  </button>
                </span>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
