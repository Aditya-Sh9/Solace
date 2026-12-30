import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Request, Response } from 'express'

const getUser = vi.hoisted(() => vi.fn())
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getUser } }) }))

import { requireAuth } from '../auth'

function run(headers: Record<string, string>, user?: Request['user']) {
  const req = { headers, user } as unknown as Request
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() }
  const next = vi.fn()
  return { req, res, next, done: requireAuth(req, res as unknown as Response, next) }
}

beforeEach(() => { getUser.mockReset() })

describe('requireAuth', () => {
  it('lets a valid token through and records who it belongs to', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'a@b.c', role: 'x' } }, error: null })
    const { req, next, done } = run({ authorization: 'Bearer good' })
    await done
    expect(getUser).toHaveBeenCalledWith('good')
    expect(req.user).toEqual({ userId: 'u1', email: 'a@b.c' })
    expect(next).toHaveBeenCalledExactlyOnceWith()
  })

  it.each([
    ['no header',        {}],
    ['another scheme',   { authorization: 'Basic abc' }],
    ['a bare token',     { authorization: 'abc' }],
  ])('turns away %s without asking Supabase', async (_name, headers) => {
    const { res, next, done } = run(headers as Record<string, string>)
    await done
    expect(res.status).toHaveBeenCalledWith(401)
    expect(next).not.toHaveBeenCalled()
    expect(getUser).not.toHaveBeenCalled()
  })

  it.each([
    ['an expired token',            { data: { user: null }, error: new Error('expired') }],
    ['an error alongside a user',   { data: { user: { id: 'u1', email: 'a@b.c' } }, error: new Error('odd') }],
    ['no user and no error',        { data: { user: null }, error: null }],
  ])('turns away %s', async (_name, answer) => {
    getUser.mockResolvedValue(answer)
    const { req, res, next, done } = run({ authorization: 'Bearer bad' })
    await done
    expect(res.status).toHaveBeenCalledWith(401)
    expect(req.user).toBeUndefined()
    expect(next).not.toHaveBeenCalled()
  })

  it('does not check the same request twice', async () => {
    const { next, done } = run({}, { userId: 'u1', email: 'a@b.c' })
    await done
    expect(next).toHaveBeenCalledOnce()
    expect(getUser).not.toHaveBeenCalled()
  })

  it('never lets someone in when Supabase is unreachable', async () => {
    getUser.mockRejectedValue(new Error('network'))
    const { next, done } = run({ authorization: 'Bearer good' })
    await expect(done).rejects.toThrow('network')
    expect(next).not.toHaveBeenCalled()
  })
})
