import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { Request, Response } from 'express'
import { errorHandler } from '../error-handler'

const log = vi.spyOn(console, 'error').mockImplementation(() => {})
function handle(err: unknown, headersSent = false) {
  const res = { headersSent, status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() }
  const next = vi.fn()
  errorHandler(err, { method: 'POST', path: '/api/checkin' } as Request, res as unknown as Response, next)
  return { status: res.status.mock.calls[0]?.[0], body: res.json.mock.calls[0]?.[0], next }
}
const http = (status: number, message: string) => Object.assign(new Error(message), { status })
const logged = () => log.mock.calls.flat().join('\n')

beforeEach(() => { log.mockClear() })
afterEach(() => { vi.useRealTimers() })

describe('errorHandler', () => {
  it('never shows what went wrong inside', () => {
    const { status, body } = handle(new Error('relation "public.users" does not exist'))
    expect(status).toBe(500)
    expect(body).toEqual({ data: null, error: expect.any(String) })
    expect(JSON.stringify(body)).not.toMatch(/public\.users/)
  })
  it('writes it to the log with the route', () => {
    handle(new Error('db down'))
    expect(logged()).toMatch(/POST \/api\/checkin: db down/)
  })
  it('copes with something thrown that is not an Error', () => { expect(handle('oops').status).toBe(500) })

  it("a broken or oversized request is the sender's mistake, not a server error", () => {
    expect(handle(http(400, 'Unexpected token'))).toMatchObject({ status: 400, body: { data: null, error: expect.any(String) } })
    expect(handle(http(413, 'request entity too large'))).toMatchObject({ status: 413, body: { data: null, error: expect.any(String) } })
  })
  // The JSON parser quotes a piece of the body in its message, and a check-in body can hold someone's notes.
  it("keeps what they were writing out of the log", () => {
    handle(http(400, `Unexpected token 'I', "{notes: I feel awful" is not valid JSON`))
    expect(logged()).not.toMatch(/I feel awful/)
  })
  it('an odd status is still a server error', () => { expect(handle(http(200, 'x')).status).toBe(500) })
  it('leaves an answer that has already started alone', () => {
    const err = new Error('late')
    const { status, next } = handle(err, true)
    expect(status).toBeUndefined()
    expect(next).toHaveBeenCalledWith(err)
  })
})
