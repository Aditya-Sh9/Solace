import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const phrase = vi.hoisted(() => ({ findMany: vi.fn(), createMany: vi.fn() }))
const writePhrases = vi.hoisted(() => vi.fn())
vi.mock('../../prisma', () => ({ prisma: { phrase } })) // any other table would throw
const getGeminiClient = vi.hoisted(() => vi.fn())
vi.mock('../../gemini/client', () => ({ getGeminiClient }))
vi.mock('../../gemini/write-phrases', () => ({ writePhrases }))

import { refillPhrases, startPhraseSchedule } from '../refill'
import { TOPICS } from '../topics'
import { STARTER } from '../starter'

const BODY = 'You had {short_nights} nights under six hours this week. That might be part of why things feel heavy.'
const stock = (n: number, age = 0) => [...TOPICS.keys()].flatMap(topic =>
  Array.from({ length: n }, (_, i) => ({ topic, title: `t${i}`, body: `b${i}`, createdAt: new Date(Date.now() - age) })))
const asked = () => writePhrases.mock.calls.flatMap(c => c[0] as string[])

beforeEach(() => {
  vi.resetAllMocks()
  phrase.findMany.mockResolvedValue([])
  phrase.createMany.mockImplementation(async ({ data }) => ({ count: data.length }))
  writePhrases.mockResolvedValue({ model: 'm', phrases: [] })
})

describe('refillPhrases', () => {
  it('asks for every topic when empty', async () => {
    await refillPhrases({ pauseMs: 0 })
    expect(new Set(asked())).toEqual(new Set(TOPICS.keys()))
  })
  it('asks for nothing when stocked, and tops everything up after a month', async () => {
    phrase.findMany.mockResolvedValue(stock(6))
    await refillPhrases({ pauseMs: 0 })
    expect(writePhrases).not.toHaveBeenCalled()
    phrase.findMany.mockResolvedValue(stock(6, 31 * 864e5))
    await refillPhrases({ pauseMs: 0 })
    expect(asked()).toHaveLength(TOPICS.size)
  })
  it('saves only lines that pass, once each', async () => {
    const p = (title: string, body = BODY, topic = 'SLEEP_DEBT') => ({ topic, title, body })
    const answer = { model: 'm', phrases: [
      p('Short nights lately'), p('Short nights lately', BODY + ' Maybe.'), p('A number made up', BODY.replace('this week', 'in 9 days')),
      p(STARTER.SLEEP_DEBT[0].title!, BODY + ' Perhaps.'), p('Nobody asked for this', BODY, 'someone'),
    ] }
    writePhrases.mockImplementation(async (topics: string[]) => (topics.includes('SLEEP_DEBT') ? answer : { model: 'm', phrases: [] }))
    const res = await refillPhrases({ pauseMs: 0 })
    expect(res.saved).toBe(1)
    expect(res.rejected).toEqual({ repeat: 2, 'invented number: 9': 1, 'unknown topic': 1 })
  })
  it('stops when Gemini is down and leaves the rest for next time', async () => {
    writePhrases.mockRejectedValue(new Error('all busy'))
    expect((await refillPhrases({ pauseMs: 0 })).stopped).toBe('all busy')
    expect(writePhrases).toHaveBeenCalledTimes(1)
  })
})

describe('refillPhrases, order and limits', () => {
  it('starts with the emptiest topic, so a cut-short run still helps', async () => {
    const [first, ...rest] = [...TOPICS.keys()].reverse()
    phrase.findMany.mockResolvedValue(stock(3).filter(r => rest.includes(r.topic)))
    await refillPhrases({ pauseMs: 0 })
    expect(asked()[0]).toBe(first)
  })
  it('stops adding to a topic that is full, however old it is', async () => {
    phrase.findMany.mockResolvedValue(stock(24, 90 * 864e5))
    await refillPhrases({ pauseMs: 0 })
    expect(writePhrases).not.toHaveBeenCalled()
  })
  it('allows the plainer model only where there is next to nothing', async () => {
    phrase.findMany.mockResolvedValue(stock(2))
    await refillPhrases({ pauseMs: 0 })
    expect(writePhrases.mock.calls.every(c => c[2].allowSmallModel === false)).toBe(true)
    phrase.findMany.mockResolvedValue([])
    writePhrases.mockClear()
    await refillPhrases({ pauseMs: 0 })
    expect(writePhrases.mock.calls.every(c => c[2].allowSmallModel === true)).toBe(true)
  })
})

describe('startPhraseSchedule', () => {
  beforeEach(() => { vi.useFakeTimers(); phrase.findMany.mockResolvedValue(stock(6)) })
  afterEach(() => { vi.useRealTimers() })
  const MIN = 60_000

  it('does nothing without a Gemini key', async () => {
    getGeminiClient.mockReturnValue(null)
    startPhraseSchedule()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('checks two minutes after start, then every six hours', async () => {
    getGeminiClient.mockReturnValue({})
    startPhraseSchedule()
    await vi.advanceTimersByTimeAsync(2 * MIN - 1)
    expect(phrase.findMany).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(phrase.findMany).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(12 * 60 * MIN)
    expect(phrase.findMany).toHaveBeenCalledTimes(3)
  })
  it('a failed run does not end the schedule', async () => {
    getGeminiClient.mockReturnValue({})
    phrase.findMany.mockRejectedValueOnce(new Error('db asleep'))
    startPhraseSchedule()
    await vi.advanceTimersByTimeAsync(6 * 60 * MIN)
    expect(phrase.findMany).toHaveBeenCalledTimes(2)
  })
  it('never runs twice at once', async () => {
    getGeminiClient.mockReturnValue({})
    phrase.findMany.mockReturnValue(new Promise(() => {})) // a run that hangs
    startPhraseSchedule()
    await vi.advanceTimersByTimeAsync(24 * 60 * MIN)
    expect(phrase.findMany).toHaveBeenCalledTimes(1)
  })
})
