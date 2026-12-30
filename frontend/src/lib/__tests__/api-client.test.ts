import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const auth = vi.hoisted(() => ({ getSession: vi.fn(), refreshSession: vi.fn() }))
vi.mock('../supabase/client', () => ({ createClient: () => ({ auth }) }))

import { apiFetch } from '../api-client'

const fetchMock = vi.fn()
const answer  = (body: unknown, status = 200) => fetchMock.mockResolvedValue(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }))
const headers = () => fetchMock.mock.calls[0][1].headers as Record<string, string>

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubGlobal('fetch', fetchMock)
  auth.getSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } })
  answer({ data: 1 })
})
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('apiFetch, sending', () => {
  it('goes to our own API with the sign-in token', async () => {
    await apiFetch('/api/x', { method: 'POST', body: '{}' })
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.invalid/api/x')
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', body: '{}' })
    expect(headers()).toMatchObject({ Authorization: 'Bearer tok', 'Content-Type': 'application/json' })
  })
  it("says which day it is for the person", async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 22, 0, 30)) // half past midnight, here
    await apiFetch('/api/x')
    expect(headers()['X-Local-Date']).toBe('2026-12-22')
  })
  it('a page can pin its own day', async () => {
    await apiFetch('/api/x', { headers: { 'X-Local-Date': '2026-12-01' } })
    expect(headers()).toMatchObject({ 'X-Local-Date': '2026-12-01', Authorization: 'Bearer tok' })
  })
  it('tries once to renew a session that is gone', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } })
    auth.refreshSession.mockResolvedValue({ data: { session: { access_token: 'new' } } })
    await apiFetch('/api/x')
    expect(headers().Authorization).toBe('Bearer new')
  })
  it('sends no token at all when signed out', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } })
    auth.refreshSession.mockResolvedValue({ data: { session: null } })
    await apiFetch('/api/x')
    expect(headers()).not.toHaveProperty('Authorization')
  })
})

describe('apiFetch, reading the answer', () => {
  it.each([
    ['a value',                         { data: { a: 1 } }, { a: 1 }],
    ['null, which means "nothing to show"', { data: null }, null],
    ['zero, false and empty text',      { data: 0 },        0],
    ['an answer without a wrapper',     { a: 1 },           { a: 1 }],
    ['a bare list',                     [1, 2],             [1, 2]],
  ])('unwraps %s', async (_name, body, data) => {
    answer(body)
    expect(await apiFetch('/api/x')).toEqual({ data, error: null })
  })

  it("passes on the server's own words", async () => {
    answer({ data: null, error: 'Try again in about 2 hours.' }, 429)
    expect(await apiFetch('/api/x')).toEqual({ data: null, error: 'Try again in about 2 hours.' })
  })
  // An object used as text on the page crashes React.
  it.each([['an object as error', { error: { fieldErrors: {} } }], ['no JSON at all', '<html>Bad gateway</html>'], ['an empty body', '']])('%s still gives plain text', async (_name, body) => {
    answer(body, 502)
    expect(await apiFetch('/api/x')).toEqual({ data: null, error: 'Request failed (502)' })
  })
  it.each([
    ['the server is unreachable', () => fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))],
    ['the answer is not JSON',    () => answer('oops')],
    ['the session check fails',   () => auth.getSession.mockRejectedValue(new Error('x'))],
  ])('never throws when %s', async (_name, arrange) => {
    arrange()
    expect(await apiFetch('/api/x')).toEqual({ data: null, error: expect.stringMatching(/not your fault/) })
  })
})
