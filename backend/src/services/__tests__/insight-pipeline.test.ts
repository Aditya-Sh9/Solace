import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const db = vi.hoisted(() => ({
  checkIn:     { count: vi.fn(), findMany: vi.fn() },
  userProfile: { findUnique: vi.fn(), updateMany: vi.fn() },
  insight:     { findMany: vi.fn(), createManyAndReturn: vi.fn() },
  phrase:      { findMany: vi.fn() },
}))
const predictPatterns = vi.hoisted(() => vi.fn())
vi.mock('../prisma', () => ({ prisma: db }))
vi.mock('../ml-client/client', () => ({ predictPatterns }))

import { runInsightPipeline } from '../insight-pipeline'

const tired = Array.from({ length: 7 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 11, 22 - i)), moodScore: 4, energyScore: 4, sleepHours: 4.5, waterGlasses: 8,
  sunlightMinutes: 40, stressLevel: 2, symptoms: [], foodGroups: [],
}))
const profile = (o = {}) => ({ dietaryPattern: null, activityLevel: null, lastInsightRefreshAt: null, ...o })

beforeEach(() => {
  vi.resetAllMocks()
  db.checkIn.count.mockResolvedValue(7)
  db.checkIn.findMany.mockResolvedValue(tired)
  db.userProfile.findUnique.mockResolvedValue(profile())
  db.userProfile.updateMany.mockResolvedValue({ count: 1 })
  db.insight.findMany.mockResolvedValue([])
  db.insight.createManyAndReturn.mockImplementation(async ({ data }) => data)
  predictPatterns.mockRejectedValue(new Error('ml asleep'))
  db.phrase.findMany.mockResolvedValue([])
})

const run = () => runInsightPipeline('u', new Date('2026-12-22T00:00:00Z'))
const LINE = { topic: 'SLEEP_DEBT', title: 'Nights cut short', body: 'You had {short_nights} nights under six hours this week. That might be part of why things feel heavy.' }

describe('runInsightPipeline', () => {
  it("puts the person's numbers into a saved Gemini line", async () => {
    db.phrase.findMany.mockResolvedValue([LINE])
    expect(await run()).toMatchObject({ status: 'ok', generated: 'gemini', insights: [
      { title: 'Nights cut short', body: LINE.body.replace('{short_nights}', '7'), flags: ['SLEEP_DEBT'] }] })
  })

  it('works before the phrases table exists', async () => {
    db.phrase.findMany.mockRejectedValue(new Error('The table `public.phrases` does not exist'))
    expect(await run()).toMatchObject({ status: 'ok', generated: 'fallback', insights: [{ flags: ['SLEEP_DEBT'] }] })
  })

  it('ignores a saved line that no longer passes the check', async () => {
    db.phrase.findMany.mockResolvedValue([{ ...LINE, body: LINE.body + ' You should rest.' }])
    expect(await run()).toMatchObject({ generated: 'fallback' })
  })

  it('adds a personal pattern from our own ML service', async () => {
    predictPatterns.mockResolvedValue({ trained: true, patterns: [{ feature: 'sleep_hours', direction: 'positive', target: 'mood', strength: 0.7 }] })
    expect((await run() as { insights: { body: string }[] }).insights[0].body).toMatch(/longer sleep/)
  })

  it('says nothing twice in a week, including what a joint card already covered', async () => {
    for (const flags of [['SLEEP_DEBT'], ['SLEEP_DEBT', 'DEHYDRATION'], ['MAGNESIUM']]) {
      db.insight.findMany.mockResolvedValue([{ title: 't', body: 'b', flags, createdAt: new Date() }])
      expect(await run()).toMatchObject({ status: 'ok', insights: [] })
    }
    expect(db.insight.createManyAndReturn).not.toHaveBeenCalled()
  })

  it('a lost race makes nothing', async () => {
    db.userProfile.updateMany.mockResolvedValue({ count: 0 })
    expect(await run()).toMatchObject({ status: 'cooldown' })
    expect(db.insight.createManyAndReturn).not.toHaveBeenCalled()
  })

  it('no profile asks for onboarding instead of pretending to cool down', async () => {
    db.userProfile.findUnique.mockResolvedValue(null)
    expect(await run()).toEqual({ status: 'needs_onboarding' })
  })

  it('hands the refresh back when saving fails', async () => {
    db.insight.createManyAndReturn.mockRejectedValue(new Error('db'))
    await expect(run()).rejects.toThrow('db')
    expect(db.userProfile.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({ data: { lastInsightRefreshAt: null } }))
  })
})

describe('who can refresh', () => {
  it('needs seven check-ins', async () => {
    db.checkIn.count.mockResolvedValue(6)
    expect(await run()).toEqual({ status: 'insufficient_data' })
    expect(db.checkIn.count).toHaveBeenCalledWith({ where: { userId: 'u', deletedAt: null } })
  })
  it('waits six hours between refreshes, and says when', async () => {
    const last = new Date(Date.now() - 5 * 36e5)
    db.userProfile.findUnique.mockResolvedValue(profile({ lastInsightRefreshAt: last }))
    expect(await run()).toEqual({ status: 'cooldown', nextRefreshAt: new Date(last.getTime() + 6 * 36e5) })
    db.userProfile.findUnique.mockResolvedValue(profile({ lastInsightRefreshAt: new Date(Date.now() - 6 * 36e5 - 1000) }))
    expect(await run()).toMatchObject({ status: 'ok' })
  })
  it('a week with nothing to say does not use up the refresh', async () => {
    db.checkIn.findMany.mockResolvedValue(tired.map(c => ({ ...c, sleepHours: 8 })))
    expect(await run()).toEqual({ status: 'no_flags' })
    expect(db.userProfile.updateMany).not.toHaveBeenCalled()
  })
  it('a model that is still learning adds nothing', async () => {
    predictPatterns.mockResolvedValue({ trained: false, patterns: [{ feature: 'sleep_hours', direction: 'positive', target: 'mood', strength: 1 }] })
    expect((await run() as { insights: { body: string }[] }).insights[0].body).not.toMatch(/longer sleep/)
  })
  it('a card from eight days ago no longer counts as told', async () => {
    db.insight.findMany.mockResolvedValue([{ title: 't', body: 'b', flags: ['SLEEP_DEBT'], createdAt: new Date(Date.now() - 8 * 864e5) }])
    expect(await run()).toMatchObject({ insights: [{ flags: ['SLEEP_DEBT'] }] })
  })
})

describe('"the past week" is the person\'s own week', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }) })
  afterEach(() => { vi.useRealTimers() })

  it.each([
    ['evening in New York, already tomorrow in UTC', '2026-12-23T01:00:00Z', '2026-12-22'],
    ['early morning in India, still yesterday in UTC', '2026-12-22T20:00:00Z', '2026-12-23'],
    ['noon in London', '2026-12-22T12:00:00Z', '2026-12-22'],
  ])('%s: today and the six days before it', async (_name, now, today) => {
    vi.setSystemTime(new Date(now))
    await runInsightPipeline('u', new Date(`${today}T00:00:00Z`))
    const since = db.checkIn.findMany.mock.calls[0][0].where.date.gte as Date
    const read  = Array.from({ length: 12 }, (_, i) => i).filter(ago => Date.parse(`${today}T00:00:00Z`) - ago * 864e5 >= since.getTime())
    expect(read).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
})
