import { apiFetch } from '../api-client'
import type { CheckInFormData, CheckInRecord, DashboardData } from '../../types/checkin'

/** `day` is the date the page was opened on, so finishing just after midnight still files it there. */
export function saveCheckIn(data: CheckInFormData, day: string) {
  return apiFetch<CheckInRecord>('/api/checkin', {
    method:  'POST',
    headers: { 'X-Local-Date': day },
    body:    JSON.stringify(data),
  })
}

export function getTodayCheckIn() {
  return apiFetch<CheckInRecord | null>('/api/checkin/today')
}

export function getDashboard() {
  return apiFetch<DashboardData>('/api/dashboard')
}

export function getCheckinHistory(days: number) {
  return apiFetch<CheckInRecord[]>(`/api/checkin/history?days=${days}`)
}
