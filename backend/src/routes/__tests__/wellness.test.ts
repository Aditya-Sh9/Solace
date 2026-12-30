import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { callRoute, day, ME } from '../../__tests__/call-route'

const db = vi.hoisted(() => ({
  user:        { upsert: vi.fn() },
  userProfile: { findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  cycleEntry:  { findUnique: vi.fn(), findMany: vi.fn(), upsert: vi.fn(), update: vi.fn() },
  checkIn:     { findMany: vi.fn(), update: vi.fn() },
  $transaction: vi.fn(),
}))
vi.mock('../../services/prisma', () => ({ prisma: db }))

import router, { LOG_SYMPTOMS } from '../wellness'

const TRACKING = { gender: 'FEMALE', cycleTracking: true, lastPeriodStart: day('2026-12-15'), cycleLength: 28, periodLength: 5 }
const TODAY = { headers: { 'X-Local-Date': '2026-12-22' } }
const call = (method: string, url: string, body?: unknown) => callRoute(router, method, url, { ...TODAY, body })
const as = (o: object | null) => db.userProfile.findUnique.mockResolvedValue(o && { ...TRACKING, ...o })

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-22T12:00:00Z'))
  as({})
  db.cycleEntry.findMany.mockResolvedValue([])
  db.checkIn.findMany.mockResolvedValue([])
  db.cycleEntry.upsert.mockImplementation(async ({ create }) => ({ symptoms: create.symptoms, intensity: create.intensity }))
})
afterEach(() => { vi.useRealTimers() })

describe('who gets in', () => {
  it.each([['GET', '/cycle'], ['PUT', '/cycle'], ['DELETE', '/cycle'], ['POST', '/cycle/started'], ['PUT', '/log'], ['GET', '/log'], ['GET', '/patterns']])(
    '%s %s is closed to accounts without the section', async (method, url) => {
      as({ gender: 'MALE' })
      expect((await call(method, url, {})).status).toBe(403)
      for (const write of [db.userProfile.upsert, db.userProfile.update, db.userProfile.updateMany, db.cycleEntry.upsert]) expect(write).not.toHaveBeenCalled()
    })
  it('is open to someone who has not onboarded or would rather not say', async () => {
    as(null);                      expect((await call('GET', '/cycle')).status).toBe(200)
    as({ gender: 'UNDISCLOSED' }); expect((await call('GET', '/cycle')).status).toBe(200)
  })
})

describe('GET /api/wellness/cycle', () => {
  it("shows where today sits, with today's log", async () => {
    db.cycleEntry.findUnique.mockResolvedValue({ symptoms: ['bloated'], intensity: 2 })
    const { data } = (await call('GET', '/cycle')).body
    expect(data).toMatchObject({ date: '2026-12-22', settings: { lastPeriodStart: '2026-12-15' }, today: { day: 8, phase: 'FOLLICULAR' }, log: { symptoms: ['bloated'], intensity: 2 } })
  })
  it('before set-up it shows a sample map and claims nothing about today', async () => {
    as({ cycleTracking: false })
    const { data } = (await call('GET', '/cycle')).body
    expect(data).toMatchObject({ settings: null, today: null, log: { symptoms: [], intensity: null } })
    expect(data.ranges).toHaveLength(4)
  })
})

describe('PUT /api/wellness/cycle', () => {
  const save = (o = {}) => call('PUT', '/cycle', { lastPeriodStart: '2026-12-15', cycleLength: 28, periodLength: 5, ...o })

  it('saves and turns tracking on', async () => {
    expect((await save()).status).toBe(200)
    expect(db.userProfile.upsert.mock.calls[0][0]).toMatchObject({ where: { userId: ME.userId }, update: { cycleTracking: true, lastPeriodStart: day('2026-12-15'), cycleLength: 28, periodLength: 5 } })
  })

  it('makes the account row before the profile that needs it', async () => {
    await save()
    expect(db.user.upsert).toHaveBeenCalledWith({ where: { id: ME.userId }, update: {}, create: { id: ME.userId, email: ME.email } })
    expect(db.user.upsert.mock.invocationCallOrder[0]).toBeLessThan(db.userProfile.upsert.mock.invocationCallOrder[0])
  })

  it('re-reads the phase of every day since the new start', async () => {
    db.checkIn.findMany.mockResolvedValue([{ id: 'c1', date: day('2026-12-16') }, { id: 'c2', date: day('2026-12-22') }])
    db.cycleEntry.findMany.mockResolvedValue([{ id: 'l1', date: day('2026-12-15') }])
    await save()
    expect(db.checkIn.findMany.mock.calls[0][0].where).toEqual({ userId: ME.userId, date: { gte: day('2026-12-15') } })
    expect(db.checkIn.update.mock.calls.map(([a]) => [a.where.id, a.data.cyclePhase])).toEqual([['c1', 'MENSTRUAL'], ['c2', 'FOLLICULAR']])
    expect(db.cycleEntry.update.mock.calls[0][0]).toEqual({ where: { id: 'l1' }, data: { phase: 'MENSTRUAL' } })
  })

  it('takes today, and 120 days ago', async () => {
    expect((await save({ lastPeriodStart: '2026-12-22' })).status).toBe(200)
    expect((await save({ lastPeriodStart: '2026-08-24' })).status).toBe(200)
  })
  it.each([
    ['tomorrow',             { lastPeriodStart: '2026-12-23' }, /hasn't happened yet/],
    ['121 days ago',         { lastPeriodStart: '2026-08-23' }, /a while ago/],
    ['an impossible date',   { lastPeriodStart: '2026-02-30' }, /looks off/],
    ['a 20-day cycle',       { cycleLength: 20 },               /looks off/],
    ['a 46-day cycle',       { cycleLength: 46 },               /looks off/],
    ['an 11-day period',     { periodLength: 11 },              /looks off/],
    ['a 1-day period',       { periodLength: 1 },               /looks off/],
  ])('refuses %s', async (_name, change, words) => {
    expect(await save(change)).toMatchObject({ status: 400, body: { data: null, error: expect.stringMatching(words) } })
    expect(db.userProfile.upsert).not.toHaveBeenCalled()
  })
})

describe('POST /api/wellness/cycle/started', () => {
  it('moves the start to today and lets the average learn', async () => {
    as({ lastPeriodStart: day('2026-11-21') }) // 31 days
    expect((await call('POST', '/cycle/started')).body.data).toEqual({ ok: true, cycleLength: 29 })
    expect(db.userProfile.update).toHaveBeenCalledWith({ where: { userId: ME.userId }, data: { lastPeriodStart: day('2026-12-22'), cycleLength: 29 } })
  })
  it('pressing it twice in a day changes nothing', async () => {
    as({ lastPeriodStart: day('2026-12-22') })
    expect((await call('POST', '/cycle/started')).body.data).toEqual({ ok: true, cycleLength: 28 })
    expect(db.userProfile.update).not.toHaveBeenCalled()
  })
  it.each([['tracking is off', { cycleTracking: false }], ['there is no start date', { lastPeriodStart: null }]])('asks for set-up first when %s', async (_n, o) => {
    as(o)
    expect((await call('POST', '/cycle/started')).status).toBe(400)
  })
})

describe('DELETE /api/wellness/cycle', () => {
  it('stops tracking and keeps what was already recorded', async () => {
    expect((await call('DELETE', '/cycle')).status).toBe(200)
    expect(db.userProfile.updateMany).toHaveBeenCalledWith({ where: { userId: ME.userId }, data: { cycleTracking: false, lastPeriodStart: null } })
    expect(db.checkIn.update).not.toHaveBeenCalled()
  })
})

describe('PUT /api/wellness/log', () => {
  const log = (body: unknown) => call('PUT', '/log', body)
  const saved = () => db.cycleEntry.upsert.mock.calls[0][0]

  it("saves today's log with its phase, for the signed-in person", async () => {
    expect((await log({ symptoms: ['bloated', 'foggy head'], intensity: 3 })).body.data).toEqual({ symptoms: ['bloated', 'foggy head'], intensity: 3 })
    expect(saved()).toMatchObject({ where: { userId_date: { userId: ME.userId, date: day('2026-12-22') } }, create: { phase: 'FOLLICULAR' }, update: { phase: 'FOLLICULAR' } })
  })
  it('counts a chip once', async () => { expect((await log({ symptoms: ['bloated', 'bloated'], intensity: 1 })).body.data.symptoms).toEqual(['bloated']) })
  it('nothing logged has no strength', async () => { expect((await log({ symptoms: [], intensity: 3 })).body.data).toEqual({ symptoms: [], intensity: null }) })
  it('works without tracking, with no phase', async () => {
    as({ cycleTracking: false })
    await log({ symptoms: ['bloated'], intensity: 1 })
    expect(saved().create.phase).toBeNull()
  })
  it.each([
    ['free text',          { symptoms: ['my own words'], intensity: 1 }],
    ['strength 4',         { symptoms: ['bloated'], intensity: 4 }],
    ['no strength field',  { symptoms: ['bloated'] }],
  ])('refuses %s', async (_n, body) => {
    expect((await log(body)).status).toBe(400)
    expect(db.cycleEntry.upsert).not.toHaveBeenCalled()
  })

  it('accepts exactly the chips the page offers', () => {
    const page  = readFileSync(join(__dirname, '../../../../frontend/src/components/wellness/SymptomLogCard.tsx'), 'utf8')
    const chips = [...page.match(/LOG_CHIPS = \[([\s\S]*?)\]/)![1].matchAll(/'([^']+)'/g)].map(m => m[1])
    expect(chips).toEqual([...LOG_SYMPTOMS])
  })
})

describe('GET /api/wellness/log and /patterns', () => {
  it('returns plain dates, oldest first, going back as far as asked', async () => {
    db.cycleEntry.findMany.mockResolvedValue([{ date: day('2026-12-20'), phase: null, symptoms: [], intensity: null }])
    expect((await call('GET', '/log?days=35')).body.data[0].date).toBe('2026-12-20')
    expect(db.cycleEntry.findMany.mock.calls[0][0]).toMatchObject({ where: { userId: ME.userId, date: { gte: day('2026-11-17') } }, orderBy: { date: 'asc' } })
  })
  it.each(['6', '366', '-30', 'x'])('refuses days=%s', async d => { expect((await call('GET', `/log?days=${d}`)).status).toBe(400) })

  it('reads patterns only from days that have a phase and are not deleted', async () => {
    const { data } = (await call('GET', '/patterns')).body
    expect(data).toMatchObject({ annotation: null, needed: 6 })
    expect(db.checkIn.findMany.mock.calls[0][0].where).toEqual({ userId: ME.userId, deletedAt: null, cyclePhase: { not: null } })
  })
})
