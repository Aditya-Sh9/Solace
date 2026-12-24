import { describe, it, expect, vi, beforeEach } from 'vitest'

const script: Record<string, (Error | string)[]> = {}
const calls: string[] = []
const mockEnv = { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: undefined as string | undefined }
vi.mock('../../../config/env', () => ({ env: mockEnv }))
vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel({ model }: { model: string }) {
      return { generateContent: async () => {
        calls.push(model)
        const next = script[model]?.shift() ?? Object.assign(new Error('busy'), { status: 503 })
        if (next instanceof Error) throw next
        return { response: { text: () => next } }
      } }
    }
  },
}))
const { writePhrases } = await import('../write-phrases')

const BEST = 'gemini-3.8-flash', STEADY = 'gemini-3.6-flash', SMALL = 'gemini-flash-lite-latest'
const GOOD = JSON.stringify({ phrases: [{ topic: 'SLEEP_DEBT', title: 'Short nights', body: 'x' }] })
const http = (status: number) => Object.assign(new Error(`[${status}]`), { status })
const write = (allowSmallModel = false) => writePhrases(['SLEEP_DEBT'], 4, { allowSmallModel, pauseMs: 0 })

beforeEach(() => { for (const k of Object.keys(script)) delete script[k]; calls.length = 0; mockEnv.GEMINI_MODEL = undefined })

describe('writePhrases', () => {
  it('waits for a better model to come back instead of settling', async () => {
    script[BEST] = [http(503), http(429), GOOD]
    expect((await write(true)).model).toBe(BEST)
    expect(calls).toEqual([BEST, STEADY, BEST, STEADY, BEST])
  })
  it('uses the small model only when allowed, and only last', async () => {
    script[SMALL] = [GOOD]
    await expect(write(false)).rejects.toThrow(/503/)
    expect(calls).not.toContain(SMALL)
    expect((await write(true)).model).toBe(SMALL)
  })
  it('gives up on a retired model straight away', async () => {
    script[BEST] = [http(404)]; script[STEADY] = [http(503), GOOD]
    expect((await write()).model).toBe(STEADY)
    expect(calls).toEqual([BEST, STEADY, STEADY])
  })
  it('stops on a key problem, without leaking the key', async () => {
    script[BEST] = [http(403)]
    await expect(write()).rejects.toThrow(/403(?!.*test-key)/)
    expect(calls).toEqual([BEST])
  })
  it('moves on when the answer is the wrong shape', async () => {
    script[BEST] = ['not json']; script[STEADY] = [GOOD]
    expect((await write()).model).toBe(STEADY)
  })
  it('honours GEMINI_MODEL', async () => {
    mockEnv.GEMINI_MODEL = 'gemini-9-flash'; script['gemini-9-flash'] = [GOOD]
    expect((await write()).model).toBe('gemini-9-flash')
  })
})
