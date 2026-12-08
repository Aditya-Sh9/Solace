'use client'

// The mood graph and the Look back calendar share one history cache and one "which day is open" state,
// so a dot on the graph and a day on the calendar are two doors to the same card.

import { useState } from 'react'
import MoodHistoryGraph from './MoodHistoryGraph'
import LookBack, { type SelectedDay } from './LookBack'
import DayDetailCard from './DayDetailCard'
import { useCheckinHistory } from '@/src/hooks/use-checkin-history'
import { dayKey } from '@/src/lib/format/calendar-dates'
import type { CheckInRecord } from '@/src/types/checkin'

export default function HistorySection({ history }: { history: CheckInRecord[] }) {
  const cache = useCheckinHistory(history)
  const [selected, setSelected] = useState<SelectedDay | null>(null)

  const pick = (from: SelectedDay['from']) => (day: string | null) =>
    setSelected(day && !(selected?.day === day && selected.from === from && from === 'graph') ? { day, from } : null)

  const graphRecord = selected?.from === 'graph' ? cache.byDay.get(selected.day) : undefined

  return (
    <>
      <div data-enter>
        <MoodHistoryGraph
          history={history}
          full={cache.isFull ? cache.records : null}
          requestFull={cache.loadAll}
          selectedDay={selected?.day ?? null}
          onSelectDay={pick('graph')}
          detail={graphRecord ? (
            <DayDetailCard record={graphRecord} onClose={() => setSelected(null)} key={dayKey(graphRecord.date)} />
          ) : null}
        />
      </div>
      <div data-enter>
        <LookBack history={cache} selected={selected} onPick={pick('calendar')} />
      </div>
    </>
  )
}
