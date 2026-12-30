import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { callRoute, day, ME } from '../../__tests__/call-route'

const db = vi.hoisted(() => ({ checkIn: { findFirst: vi.fn(), findMany: vi.fn() }, insight: { findMany: vi.fn() } }))
vi.mock('../../services/prisma', () => ({ prisma: db }))

import router from '../dashboard'

const row = (iso: string, mood: number) => ({ date: day(iso), moodScore: mood, energyScore: 3, sleepHours: null })

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-22T12:00:00Z'))
  db.checkIn.findFirst.mockResolvedValue(null)
  db.checkIn.findMany.mockResolvedValue([])
  db.insight.findMany.mockResolvedValue([])
})
afterEach(() => { vi.useRealTimers() })

describe('GET /api/dashboard', () => {
  it('works for someone with nothing logged yet', async () => {
    expect((await callRoute(router, 'GET', '/')).body.data).toEqual({
      today: null, history: [], streak: 0, insights: [],
      stats: { avgMood: null, avgEnergy: null, avgSleep: null, daysLogged: 0 },
    })
  })

  it('puts today, streak, week and insights together', async () => {
    const rows = [row('2026-12-22', 5), row('2026-12-21', 4)]
    db.checkIn.findFirst.mockResolvedValue(rows[0])
    db.checkIn.findMany.mockResolvedValue(rows)
    db.insight.findMany.mockResolvedValue([{ id: 'i1' }])
    expect((await callRoute(router, 'GET', '/')).body.data).toMatchObject({ today: rows[0], history: rows, streak: 2, stats: { avgMood: 4.5, daysLogged: 2 }, insights: [{ id: 'i1' }] })
  })

  it('every query is limited to the signed-in person, and skips deleted check-ins', async () => {
    await callRoute(router, 'GET', '/')
    for (const [args] of [...db.checkIn.findFirst.mock.calls, ...db.checkIn.findMany.mock.calls]) expect(args.where).toMatchObject({ userId: ME.userId, deletedAt: null })
    expect(db.insight.findMany.mock.calls[0][0].where).toEqual({ userId: ME.userId })
  })
})
