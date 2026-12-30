import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { callRoute, day, ME } from '../../__tests__/call-route'

const db = vi.hoisted(() => ({
  user:        { upsert: vi.fn() },
  checkIn:     { upsert: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
  userProfile: { findUnique: vi.fn() },
}))
vi.mock('../../services/prisma', () => ({ prisma: db }))

import router from '../checkin'

const ENTRY = { moodScore: 4, energyScore: 3 }
const FULL  = { ...ENTRY, sleepHours: 7.5, waterGlasses: 6, sunlightMinutes: 30, stressLevel: 2, symptoms: ['headache'], foodGroups: ['fruit'], notes: 'ok' }
const post  = (body: unknown, headers = {}) => callRoute(router, 'POST', '/', { body, headers })

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-22T20:00:00Z'))
  db.checkIn.upsert.mockImplementation(async ({ create }) => create)
  db.checkIn.findMany.mockResolvedValue([])
  db.userProfile.findUnique.mockResolvedValue(null)
})
afterEach(() => { vi.useRealTimers() })

describe('POST /api/checkin', () => {
  it('saves every answer for the signed-in person only', async () => {
    const res = await post({ ...FULL, userId: 'someone-else' })
    expect(res.status).toBe(200)
    expect(res.body.data).toEqual({ ...FULL, userId: ME.userId, date: day('2026-12-22'), cyclePhase: null })
  })

  it('files it under their own calendar day', async () => {
    await post(ENTRY, { 'X-Local-Date': '2026-12-23' })
    expect(db.checkIn.upsert.mock.calls[0][0].where).toEqual({ userId_date: { userId: ME.userId, date: day('2026-12-23') } })
  })

  it('keeps unanswered questions empty instead of guessing', async () => {
    const { body } = await post(ENTRY)
    expect(body.data).toMatchObject({ sleepHours: null, waterGlasses: null, sunlightMinutes: null, stressLevel: null, notes: null, symptoms: [], foodGroups: [] })
  })

  it('tells zero apart from unanswered', async () => {
    const { body } = await post({ ...ENTRY, sleepHours: 0, waterGlasses: 0, sunlightMinutes: 0 })
    expect(body.data).toMatchObject({ sleepHours: 0, waterGlasses: 0, sunlightMinutes: 0 })
  })

  it.each([['only the two required answers', ENTRY], ['every answer', FULL], ['zeros', { ...ENTRY, sleepHours: 0, waterGlasses: 0, sunlightMinutes: 0 }]])(
    'an edit stores exactly what a first save would: %s', async (_name, body) => {
    await post(body)
    const { create, update } = db.checkIn.upsert.mock.calls[0][0]
    const { userId: _u, date: _d, ...answers } = create
    expect(update).toEqual(answers)
  })

  it('makes the account row first, or the save would be refused by the database', async () => {
    await post(ENTRY)
    expect(db.user.upsert).toHaveBeenCalledWith({ where: { id: ME.userId }, update: {}, create: { id: ME.userId, email: ME.email } })
    expect(db.user.upsert.mock.invocationCallOrder[0]).toBeLessThan(db.checkIn.upsert.mock.invocationCallOrder[0])
  })

  it('stamps the cycle phase for that day when they track one', async () => {
    db.userProfile.findUnique.mockResolvedValue({ gender: 'FEMALE', cycleTracking: true, lastPeriodStart: day('2026-12-20'), cycleLength: 28, periodLength: 5 })
    expect((await post(ENTRY)).body.data.cyclePhase).toBe('MENSTRUAL')
  })

  it.each([
    ['no mood',               { energyScore: 3 }],
    ['no energy',             { moodScore: 3 }],
    ['mood 0',                { ...ENTRY, moodScore: 0 }],
    ['mood 7',                { ...ENTRY, moodScore: 7 }],
    ['a fractional mood',     { ...ENTRY, moodScore: 3.5 }],
    ['25 hours of sleep',     { ...ENTRY, sleepHours: 25 }],
    ['negative water',        { ...ENTRY, waterGlasses: -1 }],
    ['stress 6',              { ...ENTRY, stressLevel: 6 }],
    ['text for a number',     { ...ENTRY, sleepHours: '7' }],
    ['a note past 2,000',     { ...ENTRY, notes: 'x'.repeat(2001) }],
    ['31 symptoms',           { ...ENTRY, symptoms: Array(31).fill('headache') }],
    ['a symptom as long as a book', { ...ENTRY, symptoms: ['x'.repeat(50_000)] }],
    ['a food as long as a book',    { ...ENTRY, foodGroups: ['x'.repeat(50_000)] }],
    ['nothing',               undefined],
  ])('refuses %s, in words and without saving', async (_name, body) => {
    const res = await post(body)
    expect(res.status).toBe(400)
    expect(res.body.error).toEqual(expect.any(String)) // an object here crashes the page
    expect(db.checkIn.upsert).not.toHaveBeenCalled()
  })

  it('accepts the edges of every scale', async () => {
    expect((await post({ moodScore: 1, energyScore: 6, sleepHours: 24, waterGlasses: 30, sunlightMinutes: 720, stressLevel: 5, notes: 'x'.repeat(2000) })).status).toBe(200)
  })
})

describe('GET /api/checkin/today', () => {
  it("looks for the person's own day and skips deleted rows", async () => {
    db.checkIn.findFirst.mockResolvedValue(null)
    const res = await callRoute(router, 'GET', '/today', { headers: { 'X-Local-Date': '2026-12-23' } })
    expect(res).toEqual({ status: 200, body: { data: null } })
    expect(db.checkIn.findFirst).toHaveBeenCalledWith({ where: { userId: ME.userId, date: day('2026-12-23'), deletedAt: null } })
  })
})

describe('GET /api/checkin/history', () => {
  const take = async (query: string) => { await callRoute(router, 'GET', `/history${query}`); return db.checkIn.findMany.mock.calls[0]?.[0].take }

  it('returns 30 by default, newest first, own rows only', async () => {
    await take('')
    expect(db.checkIn.findMany).toHaveBeenCalledWith({ where: { userId: ME.userId, deletedAt: null }, orderBy: { date: 'desc' }, take: 30 })
  })
  it('honours the number asked for, up to a year', async () => { expect(await take('?days=365')).toBe(365) })

  // Prisma reads a negative `take` as "the oldest ones" and throws on a fraction.
  it.each(['-5', '2.5', '0', 'abc', '100000'])('refuses days=%s', async days => {
    expect((await callRoute(router, 'GET', `/history?days=${days}`)).status).toBe(400)
    expect(db.checkIn.findMany).not.toHaveBeenCalled()
  })
})

describe('GET /api/checkin/streak', () => {
  it('counts back from their own day', async () => {
    db.checkIn.findMany.mockResolvedValue(['2026-12-23', '2026-12-22', '2026-12-20'].map(d => ({ date: day(d) })))
    expect((await callRoute(router, 'GET', '/streak', { headers: { 'X-Local-Date': '2026-12-23' } })).body).toEqual({ data: { streak: 2 } })
  })
})
