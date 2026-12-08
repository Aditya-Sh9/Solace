'use client'

// One cache for "every check-in we know about". The dashboard seeds it with its last 30 days; the wider
// graph ranges and the Look back calendar ask for the full year once (GET /api/checkin/history, which
// already returns whole rows) and everything reads from here — no second fetch per range.

import { useCallback, useMemo, useRef, useState } from 'react'
import { getCheckinHistory } from '@/src/lib/api/checkin'
import { dayKey } from '@/src/lib/format/calendar-dates'
import type { CheckInRecord } from '@/src/types/checkin'

const FULL_DAYS = 365

export interface CheckinHistory {
  /** Newest first, like the API. Just the seed until `loadAll` lands. */
  records:  CheckInRecord[]
  /** True once the full year is in. */
  isFull:   boolean
  /** True if the full fetch failed (the seed is still shown). */
  hasFailed: boolean
  byDay:    ReadonlyMap<string, CheckInRecord>
  loadAll:  () => void
}

export function useCheckinHistory(seed: CheckInRecord[]): CheckinHistory {
  const [records,   setRecords]   = useState(seed)
  const [isFull,    setIsFull]    = useState(false)
  const [hasFailed, setHasFailed] = useState(false)
  const started = useRef(false)

  const loadAll = useCallback(() => {
    if (started.current) return
    started.current = true
    getCheckinHistory(FULL_DAYS).then(({ data }) => {
      if (data) {
        setRecords(data)
        setIsFull(true)
      } else {
        started.current = false // allow a retry the next time something asks
        setHasFailed(true)
      }
    })
  }, [])

  const byDay = useMemo(() => new Map(records.map(r => [dayKey(r.date), r] as const)), [records])

  return { records, isFull, hasFailed, byDay, loadAll }
}
