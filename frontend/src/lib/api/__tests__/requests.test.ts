import { describe, it, expect, vi, beforeEach } from 'vitest'

const apiFetch = vi.hoisted(() => vi.fn())
vi.mock('../../api-client', () => ({ apiFetch }))

import * as checkin from '../checkin'
import * as insights from '../insights'
import * as journal from '../journal'
import * as wellness from '../wellness'
import type { CheckInFormData } from '@/src/types/checkin'

beforeEach(() => { apiFetch.mockReset() })

const FORM: CheckInFormData = { moodScore: 3, energyScore: 3, sleepHours: null, waterGlasses: null, sunlightMinutes: null, stressLevel: null, symptoms: [], foodGroups: [], notes: '' }

describe('what each call asks the server for', () => {
  it('a check-in is filed under the day the page was opened on, even after midnight', () => {
    checkin.saveCheckIn(FORM, '2026-12-22')
    expect(apiFetch).toHaveBeenCalledWith('/api/checkin', { method: 'POST', headers: { 'X-Local-Date': '2026-12-22' }, body: JSON.stringify(FORM) })
  })
  it('a new page is created and an edit goes to that page: never the other way round', () => {
    const sealed = { ciphertext: 'c', iv: 'i' }
    journal.createJournalEntry({ ...sealed, date: '2026-12-22' })
    journal.updateJournalEntry('p1', sealed)
    expect(apiFetch.mock.calls.map(([url, o]) => [o.method, url])).toEqual([['POST', '/api/journal'], ['PUT', '/api/journal/p1']])
  })
  it.each<[string, () => unknown, string]>([
    ['insights, no options',   () => insights.getInsights(),                                   '/api/insights'],
    ['insights, all options',  () => insights.getInsights({ limit: 5, before: '2026-12-01T10:00:00+05:30' }), '/api/insights?limit=5&before=2026-12-01T10%3A00%3A00%2B05%3A30'],
    ['journal, no options',    () => journal.getJournalEntries(),                              '/api/journal'],
    ['journal, next pages',    () => journal.getJournalEntries({ limit: 30, cursor: 'p9' }),   '/api/journal?limit=30&cursor=p9'],
    ['history',                () => checkin.getCheckinHistory(365),                           '/api/checkin/history?days=365'],
    ['symptom history',        () => wellness.getSymptomHistory(),                             '/api/wellness/log?days=90'],
  ])('%s', (_name, call, url) => { call(); expect(apiFetch.mock.calls[0][0]).toBe(url) })
})
