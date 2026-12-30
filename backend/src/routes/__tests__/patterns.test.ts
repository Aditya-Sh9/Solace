import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { callRoute, day, ME } from '../../__tests__/call-route'
import { MlUnavailable, MlTimeout, MlSchemaError } from '../../services/ml-client/errors'

const db = vi.hoisted(() => ({ checkIn: { findMany: vi.fn() } }))
const predictPatterns = vi.hoisted(() => vi.fn())
vi.mock('../../services/prisma', () => ({ prisma: db }))
vi.mock('../../services/ml-client/client', () => ({ predictPatterns, ML_CARD_TIMEOUT_MS: 12_000 }))

import router from '../patterns'

const row = (iso: string) => ({
  id: 'secret-id', userId: ME.userId, date: day(iso), moodScore: 4, energyScore: 3, sleepHours: 7, waterGlasses: 5,
  sunlightMinutes: 20, stressLevel: 2, symptoms: ['fatigue'], foodGroups: ['fruit'], notes: 'private words', cyclePhase: 'LUTEAL',
})
const PATTERN = { feature: 'sleep_hours', target: 'mood', direction: 'positive', strength: 0.7 }
const answer = (o = {}, confidence = 0.7) => ({ trained: true, n_samples: 20, patterns: [PATTERN], quality: null, prediction: { mood: 5.5, energy: 1.2, horizon: 'next_day', confidence }, ...o })
const get = async () => (await callRoute(router, 'GET', '/', { headers: { 'X-Local-Date': '2026-12-22' } })).body.data

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-22T12:00:00Z'))
  db.checkIn.findMany.mockResolvedValue([row('2026-12-21'), row('2026-12-22')])
  predictPatterns.mockResolvedValue(answer())
})
afterEach(() => { vi.useRealTimers() })

describe('GET /api/patterns', () => {
  it('shows bands and words, never the raw numbers', async () => {
    const data = await get()
    expect(data).toEqual({
      trained: true, confidence: 'worth noticing', n_samples: 20,
      prediction: { day: 'tomorrow', mood: 'brighter', energy: 'lower' },
      patterns: [{ feature: 'sleep_hours', target: 'mood', direction: 'positive', copy: expect.any(String) }],
    })
  })

  it('sends the ML service numbers only: no notes, no names, no cycle data', async () => {
    await get()
    const sent = JSON.stringify(predictPatterns.mock.calls[0][0])
    for (const word of ['private words', 'secret-id', ME.userId, ME.email, 'LUTEAL', 'fatigue']) expect(sent).not.toContain(word)
  })

  it('asks nothing when there is nothing logged', async () => {
    db.checkIn.findMany.mockResolvedValue([])
    expect(await get()).toBeNull()
    expect(predictPatterns).not.toHaveBeenCalled()
  })

  it('says it is still learning below 14 check-ins', async () => {
    predictPatterns.mockResolvedValue(answer({ trained: false, n_samples: 9, prediction: null, patterns: [] }))
    expect(await get()).toEqual({ trained: false, confidence: 'still learning', n_samples: 9, prediction: null, patterns: [] })
  })

  it.each([[0.29, true], [0.3, false]])('confidence %d hides the card: %s', async (confidence, isHidden) => {
    predictPatterns.mockResolvedValue(answer({}, confidence))
    expect((await get()) === null).toBe(isHidden)
  })
  it('hides the card when the model would not commit to a prediction', async () => {
    predictPatterns.mockResolvedValue(answer({ prediction: null }))
    expect(await get()).toBeNull()
  })

  it('a day that has already passed is not predicted, but the patterns still hold', async () => {
    db.checkIn.findMany.mockResolvedValue([row('2026-12-18')])
    expect(await get()).toMatchObject({ prediction: null, patterns: [expect.anything()] })
  })
  it('leaves out a pattern it has no words for', async () => {
    predictPatterns.mockResolvedValue(answer({ patterns: [PATTERN, { ...PATTERN, feature: 'moon_phase' }] }))
    expect((await get()).patterns).toHaveLength(1)
  })

  it.each([['down', new MlUnavailable()], ['slow', new MlTimeout()], ['confused', new MlSchemaError('x')]])('hides the card quietly when the ML service is %s', async (_n, err) => {
    predictPatterns.mockRejectedValue(err)
    expect(await get()).toBeNull()
  })
  it('does not hide a real bug', async () => {
    predictPatterns.mockRejectedValue(new TypeError('oops'))
    await expect(get()).rejects.toThrow('oops')
  })
})
