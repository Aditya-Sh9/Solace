import { describe, it, expect, vi, beforeEach } from 'vitest'

const phrase = vi.hoisted(() => ({ findMany: vi.fn(), createMany: vi.fn() }))
const writePhrases = vi.hoisted(() => vi.fn())
vi.mock('../../prisma', () => ({ prisma: { phrase } })) // any other table would throw
vi.mock('../../gemini/client', () => ({ getGeminiClient: () => ({}) }))
vi.mock('../../gemini/write-phrases', () => ({ writePhrases }))

import { refillPhrases } from '../refill'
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
