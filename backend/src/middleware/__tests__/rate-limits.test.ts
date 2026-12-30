import { describe, it, expect, vi } from 'vitest'
import type { Request, RequestHandler, Response } from 'express'
import { addressLimiter, userLimiter, writeLimiter } from '../rate-limits'

/** Sends one request through a limiter: 200 if it was let through, or the status it was refused with. */
async function hit(limiter: RequestHandler, { method = 'POST', userId = 'a' as string | null, ip = '10.0.0.1' } = {}) {
  let status = 200, body: unknown
  const res = { headersSent: false, writableEnded: false, setHeader() {}, append() {},
    status(code: number) { status = code; return res }, send(b: unknown) { body = b; return res } }
  const req = { method, ip, headers: {}, app: { get: () => false }, ...(userId && { user: { userId, email: '' } }) }
  await new Promise<void>(resolve => {
    res.send = b => { body = b; resolve(); return res }
    void limiter(req as unknown as Request, res as unknown as Response, () => resolve())
  })
  return { status, body }
}
const times = async (n: number, f: () => Promise<{ status: number }>) => { let last = 200; for (let i = 0; i < n; i++) last = (await f()).status; return last }

describe('writeLimiter', () => {
  it('allows the limit, then says no in plain words', async () => {
    const limiter = writeLimiter(3)
    expect(await times(3, () => hit(limiter))).toBe(200)
    expect(await hit(limiter)).toEqual({ status: 429, body: { data: null, error: expect.stringMatching(/slow down/) } })
  })

  it('counts each person apart, even behind one shared address', async () => {
    const limiter = writeLimiter(1)
    await times(2, () => hit(limiter, { userId: 'busy' }))
    expect((await hit(limiter, { userId: 'someone-else' })).status).toBe(200)
  })

  it('follows a person across addresses', async () => {
    const limiter = writeLimiter(1)
    await hit(limiter, { ip: '10.0.0.1' })
    expect((await hit(limiter, { ip: '10.0.0.2' })).status).toBe(429)
  })

  it('opening pages never uses up the ability to save', async () => {
    const limiter = writeLimiter(1)
    expect(await times(20, () => hit(limiter, { method: 'GET' }))).toBe(200)
    expect((await hit(limiter)).status).toBe(200)
  })

  it.each(['PUT', 'PATCH', 'DELETE'])('counts %s as a save', async method => {
    const limiter = writeLimiter(1)
    await hit(limiter, { method })
    expect((await hit(limiter, { method })).status).toBe(429)
  })

  it('lets people back in after an hour', async () => {
    vi.useFakeTimers()
    const limiter = writeLimiter(1)
    await times(2, () => hit(limiter))
    vi.advanceTimersByTime(60 * 60 * 1000 + 1)
    expect((await hit(limiter)).status).toBe(200)
    vi.useRealTimers()
  })
})

describe('the wider limits', () => {
  it('userLimiter counts reads too: 300 in 15 minutes', async () => {
    expect(await times(300, () => hit(userLimiter, { method: 'GET', userId: 'reader' }))).toBe(200)
    expect((await hit(userLimiter, { method: 'GET', userId: 'reader' })).status).toBe(429)
  })
  it('addressLimiter goes by address, before anyone is known', async () => {
    expect(await times(1500, () => hit(addressLimiter, { userId: null, ip: '10.9.9.9' }))).toBe(200)
    expect((await hit(addressLimiter, { userId: null, ip: '10.9.9.9' })).status).toBe(429)
    expect((await hit(addressLimiter, { userId: null, ip: '10.9.9.8' })).status).toBe(200)
  })
})
