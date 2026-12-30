import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { callRoute, day, ME } from '../../__tests__/call-route'

const db = vi.hoisted(() => ({ insight: { findMany: vi.fn(), findFirst: vi.fn() } }))
const runInsightPipeline = vi.hoisted(() => vi.fn())
vi.mock('../../services/prisma', () => ({ prisma: db }))
vi.mock('../../services/insight-pipeline', () => ({ runInsightPipeline }))

import router from '../insights'

const refresh = () => callRoute(router, 'POST', '/refresh', { headers: { 'X-Local-Date': '2026-12-23' } })

beforeEach(() => { vi.resetAllMocks(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-22T20:00:00Z')); db.insight.findMany.mockResolvedValue([]) })
afterEach(() => { vi.useRealTimers() })

describe('POST /api/insights/refresh', () => {
  it("runs for the signed-in person on their own day and returns what was made", async () => {
    runInsightPipeline.mockResolvedValue({ status: 'ok', insights: [{ id: 'i' }], generated: 'gemini' })
    expect(await refresh()).toEqual({ status: 200, body: { data: { insights: [{ id: 'i' }], generated: 'gemini' } } })
    expect(runInsightPipeline).toHaveBeenCalledWith(ME.userId, day('2026-12-23'))
  })

  it('explains that it needs seven check-ins', async () => {
    runInsightPipeline.mockResolvedValue({ status: 'insufficient_data' })
    expect(await refresh()).toMatchObject({ status: 412, body: { data: null, error: expect.stringMatching(/seventh check-in/) } })
  })

  it.each([
    [5 * 60,  'about 5 hours.'],
    [61,      'about 2 hours.'],
    [60,      'about 1 hour.'],
    [1,       'about 1 hour.'],
  ])('%i minutes left reads "%s"', async (minutes, words) => {
    runInsightPipeline.mockResolvedValue({ status: 'cooldown', nextRefreshAt: new Date(Date.now() + minutes * 60_000) })
    expect(await refresh()).toMatchObject({ status: 429, body: { data: null, error: expect.stringContaining(words) } })
  })

  it('sends someone without a profile to onboarding, not to an error', async () => {
    runInsightPipeline.mockResolvedValue({ status: 'needs_onboarding' })
    expect(await refresh()).toMatchObject({ status: 200, body: { data: { insights: [], next: 'onboarding' } } })
  })

  it('a quiet week is a normal answer', async () => {
    runInsightPipeline.mockResolvedValue({ status: 'no_flags' })
    expect(await refresh()).toEqual({ status: 200, body: { data: { insights: [], generated: 'fallback' } } })
  })
})

describe('GET /api/insights', () => {
  it('lists 20 of their own, newest first', async () => {
    await callRoute(router, 'GET', '/')
    expect(db.insight.findMany).toHaveBeenCalledWith({ where: { userId: ME.userId }, orderBy: { createdAt: 'desc' }, take: 20 })
  })
  it('continues from a date', async () => {
    await callRoute(router, 'GET', '/?limit=5&before=2026-12-01T10:00:00.000Z')
    expect(db.insight.findMany.mock.calls[0][0]).toMatchObject({ take: 5, where: { createdAt: { lt: new Date('2026-12-01T10:00:00Z') } } })
  })
  it.each(['limit=0', 'limit=51', 'limit=-1', 'limit=1.5', 'before=yesterday'])('refuses %s', async q => {
    expect((await callRoute(router, 'GET', `/?${q}`)).status).toBe(400)
    expect(db.insight.findMany).not.toHaveBeenCalled()
  })
})

describe('GET /api/insights/:id', () => {
  it("looks only among the person's own, so someone else's id is simply not found", async () => {
    db.insight.findFirst.mockResolvedValue(null)
    expect((await callRoute(router, 'GET', '/theirs')).status).toBe(404)
    expect(db.insight.findFirst).toHaveBeenCalledWith({ where: { id: 'theirs', userId: ME.userId } })
  })
  it('returns their own', async () => {
    db.insight.findFirst.mockResolvedValue({ id: 'mine' })
    expect((await callRoute(router, 'GET', '/mine')).body).toEqual({ data: { id: 'mine' } })
  })
})
